const Inventory = require('../models/Inventory');
const Product = require('../models/Product');
const Warehouse = require('../models/Warehouse');
const inventoryService = require('../services/inventory.service');
const { computeStatus } = require('../services/stockStatus');
const { asyncHandler, escapeRegex, toObjectId } = require('../utils/helpers');

/** Current stock levels per (product, warehouse) with optional filters. */
exports.list = asyncHandler(async (req, res) => {
  const { warehouse, product, search, page, limit } = req.validatedQuery;
  const match = {};
  if (warehouse) match.warehouse = toObjectId(warehouse);
  if (product) match.product = toObjectId(product);

  const pipeline = [
    { $match: match },
    { $lookup: { from: Product.collection.name, localField: 'product', foreignField: '_id', as: 'product' } },
    { $unwind: '$product' },
    { $lookup: { from: Warehouse.collection.name, localField: 'warehouse', foreignField: '_id', as: 'warehouse' } },
    { $unwind: '$warehouse' },
  ];
  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    pipeline.push({ $match: { $or: [{ 'product.name': rx }, { 'product.sku': rx }] } });
  }
  pipeline.push(
    { $sort: { 'product.name': 1, 'warehouse.name': 1 } },
    {
      $facet: {
        items: [
          { $skip: (page - 1) * limit },
          { $limit: limit },
          {
            $project: {
              quantity: 1,
              updatedAt: 1,
              'product._id': 1, 'product.sku': 1, 'product.name': 1, 'product.category': 1,
              'product.price': 1, 'product.unit': 1, 'product.reorderThreshold': 1,
              'warehouse._id': 1, 'warehouse.name': 1, 'warehouse.code': 1,
            },
          },
        ],
        total: [{ $count: 'count' }],
      },
    }
  );

  const [result] = await Inventory.aggregate(pipeline);
  const total = result.total[0]?.count || 0;
  res.json({
    success: true,
    data: result.items,
    pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) },
  });
});

/** Quick balance lookup used by operation forms ("Available: N"). */
exports.balance = asyncHandler(async (req, res) => {
  const { product, warehouse } = req.validatedQuery;
  const quantity = product && warehouse ? await inventoryService.getQuantity(product, warehouse) : 0;
  let status = null;
  if (product) {
    const p = await Product.findById(product).lean();
    if (p) {
      const [agg] = await Inventory.aggregate([
        { $match: { product: p._id } },
        { $group: { _id: null, total: { $sum: '$quantity' } } },
      ]);
      status = computeStatus(agg?.total || 0, p.reorderThreshold);
    }
  }
  res.json({ success: true, data: { quantity, status } });
});

exports.stockIn = asyncHandler(async (req, res) => {
  res.status(201).json({ success: true, data: await inventoryService.stockIn(req.body, req.user) });
});

exports.stockOut = asyncHandler(async (req, res) => {
  res.status(201).json({ success: true, data: await inventoryService.stockOut(req.body, req.user) });
});

exports.adjust = asyncHandler(async (req, res) => {
  res.status(201).json({ success: true, data: await inventoryService.adjustStock(req.body, req.user) });
});

exports.transfer = asyncHandler(async (req, res) => {
  res.status(201).json({ success: true, data: await inventoryService.transferStock(req.body, req.user) });
});
