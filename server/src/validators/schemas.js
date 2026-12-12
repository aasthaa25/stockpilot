const { z } = require('zod');
const { isValidId } = require('../utils/helpers');
const { ROLES } = require('../models/User');
const { MOVEMENT_TYPES } = require('../models/StockMovement');

const objectId = (label = 'id') =>
  z.string({ required_error: `${label} is required` }).trim().refine(isValidId, `Invalid ${label}`);

const quantity = z.coerce
  .number({ invalid_type_error: 'Quantity must be a number' })
  .int('Quantity must be a whole number')
  .positive('Quantity must be greater than 0')
  .max(1_000_000, 'Quantity is too large');

const optionalText = (max) => z.string().trim().max(max).optional().default('');

const pagination = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
};

// ---------- Auth ----------
const register = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128)
    .regex(/[A-Za-z]/, 'Password must contain a letter')
    .regex(/[0-9]/, 'Password must contain a number'),
});

const login = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

// ---------- Products ----------
const productBase = {
  sku: z
    .string()
    .trim()
    .min(2, 'SKU must be at least 2 characters')
    .max(40)
    .regex(/^[A-Za-z0-9_-]+$/, 'SKU may only contain letters, numbers, dashes and underscores')
    .transform((s) => s.toUpperCase()),
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
  category: z.string().trim().min(2, 'Category is required').max(60),
  description: optionalText(1000),
  price: z.coerce.number({ invalid_type_error: 'Price must be a number' }).min(0, 'Price cannot be negative').max(10_000_000),
  unit: z.string().trim().max(20).optional().default('pcs'),
  reorderThreshold: z.coerce.number().int('Reorder threshold must be a whole number').min(0).max(1_000_000).default(10),
};

const createProduct = z.object(productBase);
const updateProduct = z
  .object({
    ...productBase,
    description: z.string().trim().max(1000).optional(),
    unit: z.string().trim().max(20).optional(),
    reorderThreshold: z.coerce.number().int().min(0).max(1_000_000).optional(),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Provide at least one field to update');

const listProducts = z.object({
  search: z.string().trim().max(100).optional(),
  category: z.string().trim().max(60).optional(),
  status: z.enum(['all', 'in_stock', 'low_stock', 'out_of_stock']).default('all'),
  sortBy: z.enum(['name', 'sku', 'category', 'price', 'totalStock', 'createdAt']).default('createdAt'),
  order: z.enum(['asc', 'desc']).default('desc'),
  ...pagination,
});

// ---------- Warehouses ----------
const warehouseBase = {
  code: z
    .string()
    .trim()
    .min(2)
    .max(12)
    .regex(/^[A-Za-z0-9-]+$/, 'Code may only contain letters, numbers and dashes')
    .transform((s) => s.toUpperCase()),
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  city: z.string().trim().min(2, 'City is required').max(60),
  address: optionalText(200),
  capacity: z.coerce.number().int().min(0).max(100_000_000).default(0),
  contactName: optionalText(80),
  isActive: z.boolean().optional(),
};

const createWarehouse = z.object(warehouseBase);
const updateWarehouse = z
  .object({
    ...warehouseBase,
    address: z.string().trim().max(200).optional(),
    capacity: z.coerce.number().int().min(0).max(100_000_000).optional(),
    contactName: z.string().trim().max(80).optional(),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Provide at least one field to update');

// ---------- Inventory operations ----------
const stockInOut = z.object({
  productId: objectId('product'),
  warehouseId: objectId('warehouse'),
  quantity,
  reason: optionalText(300),
  reference: optionalText(60),
});

const adjustment = z.object({
  productId: objectId('product'),
  warehouseId: objectId('warehouse'),
  newQuantity: z.coerce.number().int('Quantity must be a whole number').min(0, 'Stock cannot be negative').max(1_000_000),
  reason: z.string().trim().min(3, 'A reason is required for adjustments').max(300),
  reference: optionalText(60),
});

const transfer = z
  .object({
    productId: objectId('product'),
    fromWarehouseId: objectId('source warehouse'),
    toWarehouseId: objectId('destination warehouse'),
    quantity,
    reason: optionalText(300),
    reference: optionalText(60),
  })
  .refine((v) => v.fromWarehouseId !== v.toWarehouseId, {
    message: 'Source and destination warehouses must be different',
    path: ['toWarehouseId'],
  });

const listInventory = z.object({
  warehouse: objectId('warehouse').optional(),
  product: objectId('product').optional(),
  search: z.string().trim().max(100).optional(),
  ...pagination,
  limit: z.coerce.number().int().min(1).max(500).default(100),
});

// ---------- Movements ----------
const listMovements = z.object({
  type: z.enum(MOVEMENT_TYPES).optional(),
  product: objectId('product').optional(),
  warehouse: objectId('warehouse').optional(),
  user: objectId('user').optional(),
  search: z.string().trim().max(100).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  ...pagination,
});

// ---------- Users ----------
const updateUser = z
  .object({
    role: z.enum(ROLES).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((v) => v.role !== undefined || v.isActive !== undefined, 'Provide role or isActive');

module.exports = {
  register,
  login,
  createProduct,
  updateProduct,
  listProducts,
  createWarehouse,
  updateWarehouse,
  stockInOut,
  adjustment,
  transfer,
  listInventory,
  listMovements,
  updateUser,
};
