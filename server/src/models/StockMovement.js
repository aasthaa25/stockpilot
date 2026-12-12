const mongoose = require('mongoose');

const MOVEMENT_TYPES = ['IN', 'OUT', 'ADJUSTMENT', 'TRANSFER'];

/**
 * Append-only audit ledger. There are deliberately no update/delete endpoints.
 * Product/warehouse/user labels are snapshotted so history stays readable even
 * if the referenced record is renamed or deleted later.
 *
 *   IN          -> toWarehouse
 *   OUT         -> fromWarehouse
 *   TRANSFER    -> fromWarehouse + toWarehouse
 *   ADJUSTMENT  -> toWarehouse (increase) or fromWarehouse (decrease)
 */
const stockMovementSchema = new mongoose.Schema(
  {
    type: { type: String, enum: MOVEMENT_TYPES, required: true },
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    productSku: { type: String, required: true },
    productName: { type: String, required: true },
    quantity: { type: Number, required: true, min: 1 },
    fromWarehouse: { type: mongoose.Schema.Types.ObjectId, ref: 'Warehouse', default: null },
    fromWarehouseName: { type: String, default: null },
    toWarehouse: { type: mongoose.Schema.Types.ObjectId, ref: 'Warehouse', default: null },
    toWarehouseName: { type: String, default: null },
    fromBalanceAfter: { type: Number, default: null },
    toBalanceAfter: { type: Number, default: null },
    reason: { type: String, trim: true, maxlength: 300, default: '' },
    reference: { type: String, trim: true, maxlength: 60, default: '' },
    performedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    performedByName: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

stockMovementSchema.index({ createdAt: -1 });
stockMovementSchema.index({ product: 1, createdAt: -1 });
stockMovementSchema.index({ fromWarehouse: 1, createdAt: -1 });
stockMovementSchema.index({ toWarehouse: 1, createdAt: -1 });
stockMovementSchema.index({ type: 1, createdAt: -1 });

module.exports = mongoose.model('StockMovement', stockMovementSchema);
module.exports.MOVEMENT_TYPES = MOVEMENT_TYPES;
