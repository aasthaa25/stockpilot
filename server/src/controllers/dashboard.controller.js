const dashboardService = require('../services/dashboard.service');
const { asyncHandler } = require('../utils/helpers');

exports.summary = asyncHandler(async (_req, res) => {
  res.json({ success: true, data: await dashboardService.getSummary() });
});

exports.alerts = asyncHandler(async (_req, res) => {
  const alerts = await dashboardService.getAlerts();
  res.json({
    success: true,
    data: alerts,
    meta: {
      outOfStock: alerts.filter((a) => a.stockStatus === 'out_of_stock').length,
      lowStock: alerts.filter((a) => a.stockStatus === 'low_stock').length,
    },
  });
});
