const productService = require('../services/product.service');
const { asyncHandler } = require('../utils/helpers');

exports.list = asyncHandler(async (req, res) => {
  const { items, pagination } = await productService.listProducts(req.validatedQuery);
  res.json({ success: true, data: items, pagination });
});

exports.categories = asyncHandler(async (_req, res) => {
  res.json({ success: true, data: await productService.listCategories() });
});

exports.get = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await productService.getProduct(req.params.id) });
});

exports.create = asyncHandler(async (req, res) => {
  const product = await productService.createProduct(req.body, req.user);
  res.status(201).json({ success: true, data: product });
});

exports.update = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await productService.updateProduct(req.params.id, req.body) });
});

exports.remove = asyncHandler(async (req, res) => {
  await productService.deleteProduct(req.params.id);
  res.json({ success: true, data: { message: 'Product deleted' } });
});
