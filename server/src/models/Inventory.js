const mongoose = require('mongoose');

/**
 * One document per (product, warehouse) pair holding the on-hand quantity.
 * The `min: 0` validator is a last line of defence; the real guarantee against
 * negative stock is the conditional atomic update in inventory.service.js.
 */
const inventorySchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    warehouse: { type: mongoose.Schema.Types.ObjectId, ref: 'Warehouse', required: true },
    quantity: { type: Number, required: true, min: 0, default: 0 },
  },
  { timestamps: true }
);

inventorySchema.index({ product: 1, warehouse: 1 }, { unique: true });
inventorySchema.index({ warehouse: 1 });

module.exports = mongoose.model('Inventory', inventorySchema);
