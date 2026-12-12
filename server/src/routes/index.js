const express = require('express');
const { rateLimit } = require('express-rate-limit');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const ApiError = require('../utils/ApiError');
const { isValidId } = require('../utils/helpers');
const { isTest } = require('../config/env');
const s = require('../validators/schemas');

const auth = require('../controllers/auth.controller');
const products = require('../controllers/product.controller');
const warehouses = require('../controllers/warehouse.controller');
const inventory = require('../controllers/inventory.controller');
const movements = require('../controllers/movement.controller');
const dashboard = require('../controllers/dashboard.controller');
const users = require('../controllers/user.controller');

const router = express.Router();

/*
 * Permission matrix
 *  ──────────────────────────────┬───────┬─────────┬───────
 *                                │ admin │ manager │ staff
 *  View everything               │   ✓   │    ✓    │   ✓
 *  Stock in / stock out          │   ✓   │    ✓    │   ✓
 *  Adjustments / transfers       │   ✓   │    ✓    │
 *  Create / edit products, WHs   │   ✓   │    ✓    │
 *  Delete products, warehouses   │   ✓   │         │
 *  Manage users & roles          │   ✓   │         │
 */
const ADMIN = 'admin';
const MANAGER = 'manager';
const STAFF = 'staff';

const checkId = (req, _res, next) => (isValidId(req.params.id) ? next() : next(ApiError.badRequest('Invalid id')));

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: isTest ? 10_000 : 50,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { success: false, error: { message: 'Too many attempts. Please try again in a few minutes.', code: 'RATE_LIMITED' } },
});

router.get('/health', (_req, res) => res.json({ success: true, data: { status: 'ok', time: new Date().toISOString() } }));

// ----- Auth -----
router.post('/auth/register', authLimiter, validate(s.register), auth.register);
router.post('/auth/login', authLimiter, validate(s.login), auth.login);
router.get('/auth/me', authenticate, auth.me);

// Everything below requires a valid token.
router.use(authenticate);

// ----- Dashboard & alerts -----
router.get('/dashboard/summary', dashboard.summary);
router.get('/alerts', dashboard.alerts);

// ----- Products -----
router.get('/products', validate(s.listProducts, 'query'), products.list);
router.get('/products/categories', products.categories);
router.get('/products/:id', checkId, products.get);
router.post('/products', authorize(ADMIN, MANAGER), validate(s.createProduct), products.create);
router.patch('/products/:id', checkId, authorize(ADMIN, MANAGER), validate(s.updateProduct), products.update);
router.delete('/products/:id', checkId, authorize(ADMIN), products.remove);

// ----- Warehouses -----
router.get('/warehouses', warehouses.list);
router.get('/warehouses/:id', checkId, warehouses.get);
router.post('/warehouses', authorize(ADMIN, MANAGER), validate(s.createWarehouse), warehouses.create);
router.patch('/warehouses/:id', checkId, authorize(ADMIN, MANAGER), validate(s.updateWarehouse), warehouses.update);
router.delete('/warehouses/:id', checkId, authorize(ADMIN), warehouses.remove);

// ----- Inventory operations -----
router.get('/inventory', validate(s.listInventory, 'query'), inventory.list);
router.get('/inventory/balance', validate(s.listInventory, 'query'), inventory.balance);
router.post('/inventory/stock-in', authorize(ADMIN, MANAGER, STAFF), validate(s.stockInOut), inventory.stockIn);
router.post('/inventory/stock-out', authorize(ADMIN, MANAGER, STAFF), validate(s.stockInOut), inventory.stockOut);
router.post('/inventory/adjust', authorize(ADMIN, MANAGER), validate(s.adjustment), inventory.adjust);
router.post('/inventory/transfer', authorize(ADMIN, MANAGER), validate(s.transfer), inventory.transfer);

// ----- Stock movement ledger (read-only by design) -----
router.get('/movements', validate(s.listMovements, 'query'), movements.list);

// ----- Users -----
router.get('/users', authorize(ADMIN), users.list);
router.patch('/users/:id', checkId, authorize(ADMIN), validate(s.updateUser), users.update);

module.exports = router;
