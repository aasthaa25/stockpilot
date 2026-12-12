const Inventory = require('../models/Inventory');

/**
 * Aggregation stages that attach live stock figures to Product documents:
 *   totalStock, stockValue, warehouseCount, stockStatus
 * stockStatus: out_of_stock (0) | low_stock (<= reorderThreshold) | in_stock
 */
function stockStatusStages({ keepInventory = false } = {}) {
  const stages = [
    {
      $lookup: {
        from: Inventory.collection.name,
        localField: '_id',
        foreignField: 'product',
        as: 'inv',
      },
    },
    {
      $addFields: {
        totalStock: { $sum: '$inv.quantity' },
        warehouseCount: {
          $size: { $filter: { input: '$inv', as: 'i', cond: { $gt: ['$$i.quantity', 0] } } },
        },
      },
    },
    {
      $addFields: {
        stockValue: { $multiply: ['$totalStock', '$price'] },
        stockStatus: {
          $switch: {
            branches: [
              { case: { $lte: ['$totalStock', 0] }, then: 'out_of_stock' },
              { case: { $lte: ['$totalStock', '$reorderThreshold'] }, then: 'low_stock' },
            ],
            default: 'in_stock',
          },
        },
      },
    },
  ];
  if (!keepInventory) stages.push({ $project: { inv: 0, __v: 0 } });
  return stages;
}

/** Same rule in JS, used for single-document responses. */
function computeStatus(totalStock, reorderThreshold) {
  if (totalStock <= 0) return 'out_of_stock';
  if (totalStock <= reorderThreshold) return 'low_stock';
  return 'in_stock';
}

module.exports = { stockStatusStages, computeStatus };
