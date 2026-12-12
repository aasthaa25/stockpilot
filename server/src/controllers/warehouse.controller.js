const warehouseService = require('../services/warehouse.service');
const { asyncHandler } = require('../utils/helpers');

exports.list = asyncHandler(async (_req, res) => {
  res.json({ success: true, data: await warehouseService.listWarehouses() });
});

exports.get = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await warehouseService.getWarehouse(req.params.id) });
});

exports.create = asyncHandler(async (req, res) => {
  res.status(201).json({ success: true, data: await warehouseService.createWarehouse(req.body) });
});

exports.update = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await warehouseService.updateWarehouse(req.params.id, req.body) });
});

exports.remove = asyncHandler(async (req, res) => {
  await warehouseService.deleteWarehouse(req.params.id);
  res.json({ success: true, data: { message: 'Warehouse deleted' } });
});
