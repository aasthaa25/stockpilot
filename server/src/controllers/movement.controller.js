const StockMovement = require('../models/StockMovement');
const { asyncHandler, escapeRegex, toObjectId } = require('../utils/helpers');

/** Searchable, filterable, paginated view of the append-only stock ledger. */
exports.list = asyncHandler(async (req, res) => {
  const { type, product, warehouse, user, search, from, to, page, limit } = req.validatedQuery;
  const filter = {};
  if (type) filter.type = type;
  if (product) filter.product = toObjectId(product);
  if (user) filter.performedBy = toObjectId(user);
  if (warehouse) {
    const w = toObjectId(warehouse);
    filter.$or = [{ fromWarehouse: w }, { toWarehouse: w }];
  }
  if (from || to) {
    filter.createdAt = {};
    if (from) filter.createdAt.$gte = from;
    if (to) {
      const end = new Date(to);
      end.setUTCHours(23, 59, 59, 999); // inclusive end date
      filter.createdAt.$lte = end;
    }
  }
  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    const textOr = [
      { productSku: rx }, { productName: rx }, { reason: rx }, { reference: rx },
      { performedByName: rx }, { fromWarehouseName: rx }, { toWarehouseName: rx },
    ];
    if (filter.$or) {
      filter.$and = [{ $or: filter.$or }, { $or: textOr }];
      delete filter.$or;
    } else {
      filter.$or = textOr;
    }
  }

  const [items, total] = await Promise.all([
    StockMovement.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    StockMovement.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: items,
    pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) },
  });
});
