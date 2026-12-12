const Warehouse = require('../models/Warehouse');
const Inventory = require('../models/Inventory');
const Product = require('../models/Product');
const StockMovement = require('../models/StockMovement');
const ApiError = require('../utils/ApiError');
const { computeStatus } = require('./stockStatus');

/** Per-warehouse totals: units, distinct SKUs in stock, valuation. */
async function warehouseTotals(match = {}) {
  const rows = await Inventory.aggregate([
    { $match: match },
    { $lookup: { from: Product.collection.name, localField: 'product', foreignField: '_id', as: 'p' } },
    { $unwind: '$p' },
    {
      $group: {
        _id: '$warehouse',
        units: { $sum: '$quantity' },
        skuCount: { $sum: { $cond: [{ $gt: ['$quantity', 0] }, 1, 0] } },
        value: { $sum: { $multiply: ['$quantity', '$p.price'] } },
      },
    },
  ]);
  return new Map(rows.map((r) => [String(r._id), r]));
}

async function listWarehouses() {
  const [warehouses, totals] = await Promise.all([Warehouse.find().sort({ name: 1 }).lean(), warehouseTotals()]);
  return warehouses.map((w) => {
    const t = totals.get(String(w._id)) || { units: 0, skuCount: 0, value: 0 };
    return {
      ...w,
      totalUnits: t.units,
      skuCount: t.skuCount,
      stockValue: t.value,
      utilization: w.capacity > 0 ? Math.min(100, Math.round((t.units / w.capacity) * 100)) : null,
    };
  });
}

async function getWarehouse(id) {
  const warehouse = await Warehouse.findById(id).lean();
  if (!warehouse) throw ApiError.notFound('Warehouse not found');

  const [inventory, movements] = await Promise.all([
    Inventory.find({ warehouse: id }).populate('product').sort({ quantity: -1 }).lean(),
    StockMovement.find({ $or: [{ fromWarehouse: id }, { toWarehouse: id }] }).sort({ createdAt: -1 }).limit(15).lean(),
  ]);

  // Product-level totals across all warehouses (status is driven by company-wide stock).
  const productIds = inventory.filter((i) => i.product).map((i) => i.product._id);
  const totalsAgg = await Inventory.aggregate([
    { $match: { product: { $in: productIds } } },
    { $group: { _id: '$product', total: { $sum: '$quantity' } } },
  ]);
  const totalByProduct = new Map(totalsAgg.map((t) => [String(t._id), t.total]));

  const items = inventory
    .filter((i) => i.product)
    .map((i) => {
      const companyTotal = totalByProduct.get(String(i.product._id)) || 0;
      return {
        _id: i._id,
        product: {
          _id: i.product._id,
          sku: i.product.sku,
          name: i.product.name,
          category: i.product.category,
          price: i.product.price,
          unit: i.product.unit,
          reorderThreshold: i.product.reorderThreshold,
        },
        quantity: i.quantity,
        value: i.quantity * i.product.price,
        companyTotal,
        stockStatus: computeStatus(companyTotal, i.product.reorderThreshold),
        updatedAt: i.updatedAt,
      };
    });

  const totalUnits = items.reduce((s, i) => s + i.quantity, 0);
  const stockValue = items.reduce((s, i) => s + i.value, 0);
  return {
    ...warehouse,
    totalUnits,
    stockValue,
    skuCount: items.filter((i) => i.quantity > 0).length,
    utilization: warehouse.capacity > 0 ? Math.min(100, Math.round((totalUnits / warehouse.capacity) * 100)) : null,
    inventory: items,
    recentMovements: movements,
  };
}

async function createWarehouse(data) {
  if (await Warehouse.exists({ code: data.code })) {
    throw ApiError.conflict(`Warehouse code ${data.code} already exists`, { code: 'DUPLICATE_KEY' });
  }
  return Warehouse.create(data);
}

async function updateWarehouse(id, data) {
  if (data.code && (await Warehouse.exists({ code: data.code, _id: { $ne: id } }))) {
    throw ApiError.conflict(`Warehouse code ${data.code} already exists`, { code: 'DUPLICATE_KEY' });
  }
  const warehouse = await Warehouse.findByIdAndUpdate(id, data, { new: true, runValidators: true });
  if (!warehouse) throw ApiError.notFound('Warehouse not found');
  return warehouse;
}

async function deleteWarehouse(id) {
  const warehouse = await Warehouse.findById(id);
  if (!warehouse) throw ApiError.notFound('Warehouse not found');
  const [agg] = await Inventory.aggregate([
    { $match: { warehouse: warehouse._id } },
    { $group: { _id: null, total: { $sum: '$quantity' } } },
  ]);
  if ((agg?.total || 0) > 0) {
    throw ApiError.conflict(
      `Cannot delete ${warehouse.name}: it still holds ${agg.total} units. Transfer or stock out first.`,
      { code: 'STOCK_ON_HAND' }
    );
  }
  await Inventory.deleteMany({ warehouse: warehouse._id });
  await warehouse.deleteOne();
  return warehouse;
}

module.exports = { listWarehouses, getWarehouse, createWarehouse, updateWarehouse, deleteWarehouse, warehouseTotals };
