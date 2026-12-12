const request = require('supertest');
const app = require('../src/app');
const User = require('../src/models/User');
const { startDb, stopDb, clearDb, createUser, createFixtures } = require('./helpers');

beforeAll(startDb);
afterAll(stopDb);
beforeEach(clearDb);

describe('Authentication', () => {
  it('registers a user as Staff (role cannot be self-assigned) and hashes the password', async () => {
    const res = await request(app).post('/api/auth/register')
      .send({ name: 'New Person', email: 'New@Example.com', password: 'Secret123', role: 'admin' });
    expect(res.status).toBe(201);
    expect(res.body.data.token).toEqual(expect.any(String));
    expect(res.body.data.user).toMatchObject({ email: 'new@example.com', role: 'staff' });
    expect(res.body.data.user.password).toBeUndefined();

    const stored = await User.findOne({ email: 'new@example.com' }).select('+password');
    expect(stored.password).not.toBe('Secret123');
    expect(stored.password).toMatch(/^\$2[aby]\$/);
  });

  it('rejects weak passwords and duplicate emails', async () => {
    const weak = await request(app).post('/api/auth/register').send({ name: 'A B', email: 'a@b.co', password: 'short' });
    expect(weak.status).toBe(400);

    await request(app).post('/api/auth/register').send({ name: 'A B', email: 'dup@b.co', password: 'Password1' });
    const dup = await request(app).post('/api/auth/register').send({ name: 'A B', email: 'dup@b.co', password: 'Password1' });
    expect(dup.status).toBe(409);
  });

  it('logs in with valid credentials and rejects invalid ones with a generic message', async () => {
    await createUser('manager', { email: 'pm@test.dev' });
    const ok = await request(app).post('/api/auth/login').send({ email: 'pm@test.dev', password: 'Password123' });
    expect(ok.status).toBe(200);
    expect(ok.body.data.user.role).toBe('manager');

    const bad = await request(app).post('/api/auth/login').send({ email: 'pm@test.dev', password: 'wrong-pass1' });
    const unknown = await request(app).post('/api/auth/login').send({ email: 'nobody@test.dev', password: 'wrong-pass1' });
    expect(bad.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(bad.body.error.message).toBe(unknown.body.error.message);
  });

  it('protects API routes', async () => {
    expect((await request(app).get('/api/products')).status).toBe(401);
    expect((await request(app).get('/api/products').set('Authorization', 'Bearer not-a-jwt')).status).toBe(401);
    const { auth } = await createUser('staff');
    expect((await request(app).get('/api/products').set(auth)).status).toBe(200);
  });

  it('blocks disabled accounts even with a valid token', async () => {
    const { user, auth } = await createUser('staff');
    await User.updateOne({ _id: user._id }, { isActive: false });
    expect((await request(app).get('/api/auth/me').set(auth)).status).toBe(401);
  });
});

describe('Role-based access control', () => {
  const productBody = { sku: 'abc-1', name: 'Gadget', category: 'Tools', price: 50, reorderThreshold: 5 };

  it('lets managers create products but not delete them', async () => {
    const { auth } = await createUser('manager');
    const created = await request(app).post('/api/products').set(auth).send(productBody);
    expect(created.status).toBe(201);
    expect(created.body.data.sku).toBe('ABC-1');
    expect((await request(app).delete(`/api/products/${created.body.data._id}`).set(auth)).status).toBe(403);
  });

  it('forbids staff from creating products or warehouses', async () => {
    const { auth } = await createUser('staff');
    expect((await request(app).post('/api/products').set(auth).send(productBody)).status).toBe(403);
    expect((await request(app).post('/api/warehouses').set(auth).send({ code: 'X1', name: 'X one', city: 'Goa' })).status).toBe(403);
  });

  it('restricts user management to admins and prevents self-demotion', async () => {
    const admin = await createUser('admin');
    const staff = await createUser('staff');
    expect((await request(app).get('/api/users').set(staff.auth)).status).toBe(403);

    const promote = await request(app).patch(`/api/users/${staff.user._id}`).set(admin.auth).send({ role: 'manager' });
    expect(promote.status).toBe(200);
    expect(promote.body.data.role).toBe('manager');

    const self = await request(app).patch(`/api/users/${admin.user._id}`).set(admin.auth).send({ role: 'staff' });
    expect(self.status).toBe(400);
  });
});

describe('Products', () => {
  let auth;
  beforeEach(async () => { ({ auth } = await createUser('admin')); });

  it('validates input and rejects duplicate SKUs', async () => {
    const invalid = await request(app).post('/api/products').set(auth).send({ sku: '!!', name: '', price: -1 });
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.details.length).toBeGreaterThan(0);

    const body = { sku: 'DUP-1', name: 'Thing', category: 'Misc', price: 10 };
    await request(app).post('/api/products').set(auth).send(body);
    const dup = await request(app).post('/api/products').set(auth).send({ ...body, sku: 'dup-1' });
    expect(dup.status).toBe(409);
  });

  it('computes stock status, and supports search, filters and sorting', async () => {
    const { product, w1 } = await createFixtures(); // threshold 10
    await request(app).post('/api/products').set(auth).send({ sku: 'ZED-9', name: 'Zed Item', category: 'Other', price: 5, reorderThreshold: 2 });
    await request(app).post('/api/inventory/stock-in').set(auth)
      .send({ productId: String(product._id), warehouseId: String(w1._id), quantity: 6 });

    const all = await request(app).get('/api/products?sortBy=name&order=asc').set(auth);
    expect(all.body.data.map((p) => p.sku)).toEqual(['TEST-001', 'ZED-9']);
    expect(all.body.data[0]).toMatchObject({ totalStock: 6, stockStatus: 'low_stock', stockValue: 600 });
    expect(all.body.data[1]).toMatchObject({ totalStock: 0, stockStatus: 'out_of_stock' });

    const low = await request(app).get('/api/products?status=low_stock').set(auth);
    expect(low.body.data.map((p) => p.sku)).toEqual(['TEST-001']);

    const search = await request(app).get('/api/products?search=zed').set(auth);
    expect(search.body.pagination.total).toBe(1);

    const regexSafe = await request(app).get('/api/products?search=(((').set(auth);
    expect(regexSafe.status).toBe(200);
  });

  it('refuses to delete a product that still has stock on hand', async () => {
    const { product, w1 } = await createFixtures();
    await request(app).post('/api/inventory/stock-in').set(auth)
      .send({ productId: String(product._id), warehouseId: String(w1._id), quantity: 3 });
    const res = await request(app).delete(`/api/products/${product._id}`).set(auth);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('STOCK_ON_HAND');
  });
});

describe('Ledger, dashboard and alerts', () => {
  it('filters the movement ledger by type, warehouse and search text', async () => {
    const { auth } = await createUser('admin');
    const { product, w1, w2 } = await createFixtures();
    const pid = String(product._id);
    await request(app).post('/api/inventory/stock-in').set(auth).send({ productId: pid, warehouseId: String(w1._id), quantity: 30, reference: 'PO-777' });
    await request(app).post('/api/inventory/stock-out').set(auth).send({ productId: pid, warehouseId: String(w1._id), quantity: 5 });
    await request(app).post('/api/inventory/transfer').set(auth).send({ productId: pid, fromWarehouseId: String(w1._id), toWarehouseId: String(w2._id), quantity: 10 });

    const all = await request(app).get('/api/movements').set(auth);
    expect(all.body.pagination.total).toBe(3);
    expect(all.body.data[0].type).toBe('TRANSFER'); // newest first

    const outs = await request(app).get('/api/movements?type=OUT').set(auth);
    expect(outs.body.data).toHaveLength(1);

    const atB = await request(app).get(`/api/movements?warehouse=${w2._id}`).set(auth);
    expect(atB.body.data.map((m) => m.type)).toEqual(['TRANSFER']);

    const byRef = await request(app).get('/api/movements?search=po-777').set(auth);
    expect(byRef.body.data).toHaveLength(1);
  });

  it('reports KPIs and alerts on the dashboard', async () => {
    const { auth } = await createUser('staff');
    const { product, w1 } = await createFixtures();
    await request(app).post('/api/inventory/stock-in').set(auth).send({ productId: String(product._id), warehouseId: String(w1._id), quantity: 4 });

    const res = await request(app).get('/api/dashboard/summary').set(auth);
    expect(res.status).toBe(200);
    expect(res.body.data.kpis).toMatchObject({ totalProducts: 1, totalUnits: 4, totalWarehouses: 2, valuation: 400, lowStock: 1, outOfStock: 0 });
    expect(res.body.data.movementTrend).toHaveLength(14);
    expect(res.body.data.alerts[0]).toMatchObject({ sku: 'TEST-001', stockStatus: 'low_stock', shortfall: 6 });

    const alerts = await request(app).get('/api/alerts').set(auth);
    expect(alerts.body.meta).toEqual({ lowStock: 1, outOfStock: 0 });
  });
});
