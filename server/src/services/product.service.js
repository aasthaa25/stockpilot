const Product = require('../models/Product');
const Inventory = require('../models/Inventory');
const StockMovement = require('../models/StockMovement');
const ApiError = require('../utils/ApiError');
const { escapeRegex } = require('../utils/helpers');
const { stockStatusStages, computeStatus } = require('./stockStatus');

async function listProducts({ search, category, status, sortBy, order, page, limit }) {
  const match = {};
  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    match.$or = [{ name: rx }, { sku: rx }, { category: rx }];
  }
  if (category) match.category = category;

  const pipeline = [{ $match: match }, ...stockStatusStages()];
  if (status && status !== 'all') pipeline.push({ $match: { stockStatus: status } });
  pipeline.push(
    { $sort: { [sortBy]: order === 'asc' ? 1 : -1, _id: 1 } },
    {
      $facet: {
        items: [{ $skip: (page - 1) * limit }, { $limit: limit }],
        total: [{ $count: 'count' }],
      },
    }
  );

  const [result] = await Product.aggregate(pipeline).collation({ locale: 'en', strength: 2 });
  const total = result.total[0]?.count || 0;
  return {
    items: result.items,
    pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) },
  };
}

async function getProduct(id) {
  const product = await Product.findById(id).lean();
  if (!product) throw ApiError.notFound('Product not found');

  const [inventory, movements] = await Promise.all([
    Inventory.find({ product: id }).populate('warehouse', 'name code city isActive').sort({ quantity: -1 }).lean(),
    StockMovement.find({ product: id }).sort({ createdAt: -1 }).limit(15).lean(),
  ]);

  const totalStock = inventory.reduce((sum, i) => sum + i.quantity, 0);
  return {
    ...product,
    totalStock,
    stockValue: totalStock * product.price,
    stockStatus: computeStatus(totalStock, product.reorderThreshold),
    inventory: inventory.filter((i) => i.warehouse),
    recentMovements: movements,
  };
}

async function createProduct(data, user) {
  const exists = await Product.exists({ sku: data.sku });
  if (exists) throw ApiError.conflict(`SKU ${data.sku} already exists`, { code: 'DUPLICATE_KEY' });
  return Product.create({ ...data, createdBy: user._id });
}

async function updateProduct(id, data) {
  if (data.sku) {
    const clash = await Product.exists({ sku: data.sku, _id: { $ne: id } });
    if (clash) throw ApiError.conflict(`SKU ${data.sku} already exists`, { code: 'DUPLICATE_KEY' });
  }
  const product = await Product.findByIdAndUpdate(id, data, { new: true, runValidators: true });
  if (!product) throw ApiError.notFound('Product not found');
  return product;
}

async function deleteProduct(id) {
  const product = await Product.findById(id);
  if (!product) throw ApiError.notFound('Product not found');
  const [agg] = await Inventory.aggregate([
    { $match: { product: product._id } },
    { $group: { _id: null, total: { $sum: '$quantity' } } },
  ]);
  const onHand = agg?.total || 0;
  if (onHand > 0) {
    throw ApiError.conflict(
      `Cannot delete ${product.sku}: ${onHand} units still on hand. Stock out or adjust to zero first.`,
      { code: 'STOCK_ON_HAND' }
    );
  }
  await Inventory.deleteMany({ product: product._id });
  await product.deleteOne();
  // Ledger entries are intentionally retained (they hold SKU/name snapshots).
  return product;
}

async function listCategories() {
  const cats = await Product.distinct('category');
  return cats.sort((a, b) => a.localeCompare(b));
}

module.exports = { listProducts, getProduct, createProduct, updateProduct, deleteProduct, listCategories };
