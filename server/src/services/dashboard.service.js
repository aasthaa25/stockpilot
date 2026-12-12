const Product = require('../models/Product');
const Warehouse = require('../models/Warehouse');
const Inventory = require('../models/Inventory');
const StockMovement = require('../models/StockMovement');
const { stockStatusStages } = require('./stockStatus');
const { warehouseTotals } = require('./warehouse.service');

const TREND_DAYS = 14;

async function getAlerts({ limit } = {}) {
  const pipeline = [
    ...stockStatusStages(),
    { $match: { stockStatus: { $in: ['low_stock', 'out_of_stock'] } } },
    { $sort: { totalStock: 1, name: 1 } },
  ];
  if (limit) pipeline.push({ $limit: limit });
  const products = await Product.aggregate(pipeline);

  const inv = await Inventory.find({ product: { $in: products.map((p) => p._id) } })
    .populate('warehouse', 'name code')
    .lean();
  const byProduct = new Map();
  inv.forEach((i) => {
    if (!i.warehouse) return;
    const key = String(i.product);
    if (!byProduct.has(key)) byProduct.set(key, []);
    byProduct.get(key).push({ warehouse: i.warehouse, quantity: i.quantity });
  });

  return products.map((p) => ({
    ...p,
    shortfall: Math.max(0, p.reorderThreshold - p.totalStock),
    suggestedReorder: Math.max(p.reorderThreshold * 2 - p.totalStock, 0),
    warehouses: byProduct.get(String(p._id)) || [],
  }));
}

async function getSummary() {
  const since = new Date();
  since.setUTCHours(0, 0, 0, 0);
  since.setUTCDate(since.getUTCDate() - (TREND_DAYS - 1));

  const [totalProducts, warehouses, statsAgg, categoryAgg, totals, recentMovements, trendAgg, alerts] =
    await Promise.all([
      Product.countDocuments(),
      Warehouse.find().select('name code isActive capacity').lean(),
      Product.aggregate([
        ...stockStatusStages(),
        {
          $group: {
            _id: null,
            totalUnits: { $sum: '$totalStock' },
            valuation: { $sum: '$stockValue' },
            lowStock: { $sum: { $cond: [{ $eq: ['$stockStatus', 'low_stock'] }, 1, 0] } },
            outOfStock: { $sum: { $cond: [{ $eq: ['$stockStatus', 'out_of_stock'] }, 1, 0] } },
          },
        },
      ]),
      Product.aggregate([
        ...stockStatusStages(),
        { $group: { _id: '$category', units: { $sum: '$totalStock' }, value: { $sum: '$stockValue' }, products: { $sum: 1 } } },
        { $sort: { value: -1 } },
      ]),
      warehouseTotals(),
      StockMovement.find().sort({ createdAt: -1 }).limit(8).lean(),
      StockMovement.aggregate([
        { $match: { createdAt: { $gte: since } } },
        {
          $group: {
            _id: { day: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, type: '$type' },
            qty: { $sum: '$quantity' },
          },
        },
      ]),
      getAlerts({ limit: 6 }),
    ]);

  const stats = statsAgg[0] || { totalUnits: 0, valuation: 0, lowStock: 0, outOfStock: 0 };

  const stockByWarehouse = warehouses
    .map((w) => {
      const t = totals.get(String(w._id)) || { units: 0, value: 0, skuCount: 0 };
      return { _id: w._id, name: w.name, code: w.code, units: t.units, value: t.value, skuCount: t.skuCount };
    })
    .sort((a, b) => b.units - a.units);

  // Fill every day in the window so the chart has a continuous x-axis.
  const trendMap = new Map();
  for (let i = 0; i < TREND_DAYS; i += 1) {
    const d = new Date(since);
    d.setUTCDate(since.getUTCDate() + i);
    const key = d.toISOString().slice(0, 10);
    trendMap.set(key, { date: key, IN: 0, OUT: 0, TRANSFER: 0, ADJUSTMENT: 0 });
  }
  trendAgg.forEach((r) => {
    const row = trendMap.get(r._id.day);
    if (row) row[r._id.type] = r.qty;
  });

  return {
    kpis: {
      totalProducts,
      totalUnits: stats.totalUnits,
      totalWarehouses: warehouses.length,
      activeWarehouses: warehouses.filter((w) => w.isActive).length,
      valuation: stats.valuation,
      lowStock: stats.lowStock,
      outOfStock: stats.outOfStock,
    },
    stockByWarehouse,
    stockByCategory: categoryAgg.map((c) => ({ category: c._id, units: c.units, value: c.value, products: c.products })),
    movementTrend: [...trendMap.values()],
    recentMovements,
    alerts,
  };
}

module.exports = { getSummary, getAlerts };
