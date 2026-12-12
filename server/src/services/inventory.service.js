const mongoose = require('mongoose');
const Inventory = require('../models/Inventory');
const Product = require('../models/Product');
const Warehouse = require('../models/Warehouse');
const StockMovement = require('../models/StockMovement');
const ApiError = require('../utils/ApiError');
const { supportsTransactions } = require('../config/db');

/**
 * Stock mutation engine.
 *
 * Safety model (defence in depth):
 *  1. Every decrement is a single conditional atomic update
 *     (`quantity: { $gte: qty }` + `$inc: -qty`). MongoDB applies it to one
 *     document atomically, so two concurrent stock-outs can never drive a
 *     balance below zero — with or without transactions.
 *  2. When the deployment supports transactions (replica set / Atlas), all
 *     writes of an operation (balances + ledger entry) run inside one
 *     multi-document transaction: they commit together or not at all.
 *  3. When transactions are NOT available (standalone mongod), each write
 *     registers a compensating action; if a later step fails, compensations
 *     run in reverse order to restore the previous balances (saga pattern).
 */

async function execute(work) {
  if (supportsTransactions()) {
    const session = await mongoose.startSession();
    try {
      let result;
      await session.withTransaction(async () => {
        result = await work({ session, undo: [] });
      });
      return result;
    } finally {
      await session.endSession();
    }
  }

  const ctx = { session: null, undo: [] };
  try {
    return await work(ctx);
  } catch (err) {
    for (const compensate of ctx.undo.reverse()) {
      try {
        // eslint-disable-next-line no-await-in-loop
        await compensate();
      } catch (compErr) {
        console.error('[inventory] compensation failed — manual reconciliation required', compErr);
      }
    }
    throw err;
  }
}

async function loadProduct(productId, session) {
  const product = await Product.findById(productId).session(session);
  if (!product) throw ApiError.notFound('Product not found');
  return product;
}

async function loadWarehouse(warehouseId, session, label = 'Warehouse') {
  const warehouse = await Warehouse.findById(warehouseId).session(session);
  if (!warehouse) throw ApiError.notFound(`${label} not found`);
  if (!warehouse.isActive) throw ApiError.badRequest(`${label} "${warehouse.name}" is inactive`);
  return warehouse;
}

async function getQuantity(productId, warehouseId, session) {
  const inv = await Inventory.findOne({ product: productId, warehouse: warehouseId }).session(session);
  return inv ? inv.quantity : 0;
}

async function increment(ctx, productId, warehouseId, qty) {
  let doc;
  try {
    doc = await Inventory.findOneAndUpdate(
      { product: productId, warehouse: warehouseId },
      { $inc: { quantity: qty } },
      { new: true, upsert: true, setDefaultsOnInsert: true, session: ctx.session }
    );
  } catch (err) {
    // Two first-time upserts racing on the unique index: retry as a plain update.
    if (err.code !== 11000 || ctx.session) throw err;
    doc = await Inventory.findOneAndUpdate(
      { product: productId, warehouse: warehouseId },
      { $inc: { quantity: qty } },
      { new: true }
    );
  }
  ctx.undo.push(() => Inventory.updateOne({ _id: doc._id }, { $inc: { quantity: -qty } }));
  return doc;
}

async function decrement(ctx, productId, warehouseId, qty, warehouseName) {
  const doc = await Inventory.findOneAndUpdate(
    { product: productId, warehouse: warehouseId, quantity: { $gte: qty } },
    { $inc: { quantity: -qty } },
    { new: true, session: ctx.session }
  );
  if (!doc) {
    const available = await getQuantity(productId, warehouseId, ctx.session);
    throw ApiError.conflict(
      `Insufficient stock in ${warehouseName}: ${available} available, ${qty} requested`,
      { code: 'INSUFFICIENT_STOCK', details: { available, requested: qty } }
    );
  }
  ctx.undo.push(() => Inventory.updateOne({ _id: doc._id }, { $inc: { quantity: qty } }));
  return doc;
}

async function recordMovement(ctx, data) {
  const [movement] = await StockMovement.create([data], { session: ctx.session });
  return movement;
}

const actor = (user) => ({ performedBy: user._id, performedByName: user.name });
const productSnapshot = (p) => ({ product: p._id, productSku: p.sku, productName: p.name });

async function stockIn({ productId, warehouseId, quantity, reason, reference }, user) {
  return execute(async (ctx) => {
    const product = await loadProduct(productId, ctx.session);
    const warehouse = await loadWarehouse(warehouseId, ctx.session);
    const inv = await increment(ctx, product._id, warehouse._id, quantity);
    const movement = await recordMovement(ctx, {
      type: 'IN',
      ...productSnapshot(product),
      quantity,
      toWarehouse: warehouse._id,
      toWarehouseName: warehouse.name,
      toBalanceAfter: inv.quantity,
      reason: reason || 'Stock received',
      reference,
      ...actor(user),
    });
    return { movement, balance: inv.quantity };
  });
}

async function stockOut({ productId, warehouseId, quantity, reason, reference }, user) {
  return execute(async (ctx) => {
    const product = await loadProduct(productId, ctx.session);
    const warehouse = await loadWarehouse(warehouseId, ctx.session);
    const inv = await decrement(ctx, product._id, warehouse._id, quantity, warehouse.name);
    const movement = await recordMovement(ctx, {
      type: 'OUT',
      ...productSnapshot(product),
      quantity,
      fromWarehouse: warehouse._id,
      fromWarehouseName: warehouse.name,
      fromBalanceAfter: inv.quantity,
      reason: reason || 'Stock dispatched',
      reference,
      ...actor(user),
    });
    return { movement, balance: inv.quantity };
  });
}

async function adjustStock({ productId, warehouseId, newQuantity, reason, reference }, user) {
  return execute(async (ctx) => {
    const product = await loadProduct(productId, ctx.session);
    const warehouse = await loadWarehouse(warehouseId, ctx.session);
    const existing = await Inventory.findOne({ product: product._id, warehouse: warehouse._id }).session(ctx.session);
    const current = existing ? existing.quantity : 0;
    const delta = newQuantity - current;
    if (delta === 0) throw ApiError.badRequest(`Stock is already ${current}; nothing to adjust`);

    let balance;
    if (existing) {
      // Optimistic concurrency: only apply if nobody changed the balance since we read it.
      const updated = await Inventory.findOneAndUpdate(
        { _id: existing._id, quantity: current },
        { $set: { quantity: newQuantity } },
        { new: true, session: ctx.session }
      );
      if (!updated) {
        throw ApiError.conflict('Stock changed while adjusting. Please refresh and try again.', { code: 'CONCURRENT_UPDATE' });
      }
      ctx.undo.push(() => Inventory.updateOne({ _id: existing._id }, { $inc: { quantity: -delta } }));
      balance = updated.quantity;
    } else {
      balance = (await increment(ctx, product._id, warehouse._id, newQuantity)).quantity;
    }

    const side = delta > 0
      ? { toWarehouse: warehouse._id, toWarehouseName: warehouse.name, toBalanceAfter: balance }
      : { fromWarehouse: warehouse._id, fromWarehouseName: warehouse.name, fromBalanceAfter: balance };

    const movement = await recordMovement(ctx, {
      type: 'ADJUSTMENT',
      ...productSnapshot(product),
      quantity: Math.abs(delta),
      ...side,
      reason: `${reason} (${current} → ${newQuantity})`,
      reference,
      ...actor(user),
    });
    return { movement, balance, previous: current, delta };
  });
}

async function transferStock({ productId, fromWarehouseId, toWarehouseId, quantity, reason, reference }, user) {
  if (String(fromWarehouseId) === String(toWarehouseId)) {
    throw ApiError.badRequest('Source and destination warehouses must be different');
  }
  return execute(async (ctx) => {
    const product = await loadProduct(productId, ctx.session);
    const from = await loadWarehouse(fromWarehouseId, ctx.session, 'Source warehouse');
    const to = await loadWarehouse(toWarehouseId, ctx.session, 'Destination warehouse');

    const source = await decrement(ctx, product._id, from._id, quantity, from.name);
    const dest = await increment(ctx, product._id, to._id, quantity);

    const movement = await recordMovement(ctx, {
      type: 'TRANSFER',
      ...productSnapshot(product),
      quantity,
      fromWarehouse: from._id,
      fromWarehouseName: from.name,
      fromBalanceAfter: source.quantity,
      toWarehouse: to._id,
      toWarehouseName: to.name,
      toBalanceAfter: dest.quantity,
      reason: reason || `Transfer ${from.code} → ${to.code}`,
      reference,
      ...actor(user),
    });
    return { movement, fromBalance: source.quantity, toBalance: dest.quantity };
  });
}

module.exports = { stockIn, stockOut, adjustStock, transferStock, getQuantity };
