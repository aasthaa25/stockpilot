const request = require('supertest');
const app = require('../src/app');
const Inventory = require('../src/models/Inventory');
const StockMovement = require('../src/models/StockMovement');
const { setTransactionOverride, supportsTransactions } = require('../src/config/db');
const { startDb, stopDb, clearDb, createUser, createFixtures } = require('./helpers');

let admin; let manager; let staff; let product; let w1; let w2;

const qtyAt = async (warehouse) => {
  const inv = await Inventory.findOne({ product: product._id, warehouse: warehouse._id });
  return inv ? inv.quantity : 0;
};

const stockIn = (auth, warehouse, quantity) =>
  request(app).post('/api/inventory/stock-in').set(auth)
    .send({ productId: String(product._id), warehouseId: String(warehouse._id), quantity, reason: 'Test receipt' });

const stockOut = (auth, warehouse, quantity) =>
  request(app).post('/api/inventory/stock-out').set(auth)
    .send({ productId: String(product._id), warehouseId: String(warehouse._id), quantity, reason: 'Test dispatch' });

const transfer = (auth, from, to, quantity) =>
  request(app).post('/api/inventory/transfer').set(auth)
    .send({ productId: String(product._id), fromWarehouseId: String(from._id), toWarehouseId: String(to._id), quantity });

beforeAll(startDb);
afterAll(stopDb);
beforeEach(async () => {
  await clearDb();
  setTransactionOverride(null);
  admin = await createUser('admin');
  manager = await createUser('manager');
  staff = await createUser('staff');
  ({ product, w1, w2 } = await createFixtures());
});

describe('environment', () => {
  it('runs against a replica set with transactions enabled', () => {
    expect(supportsTransactions()).toBe(true);
  });
});

describe('Stock in', () => {
  it('increases the balance and writes an auditable ledger entry', async () => {
    const res = await stockIn(staff.auth, w1, 25);
    expect(res.status).toBe(201);
    expect(res.body.data.balance).toBe(25);
    expect(await qtyAt(w1)).toBe(25);

    const [movement] = await StockMovement.find({});
    expect(movement).toMatchObject({
      type: 'IN', quantity: 25, productSku: 'TEST-001', toWarehouseName: 'Warehouse A',
      toBalanceAfter: 25, reason: 'Test receipt', performedByName: staff.user.name,
    });
    expect(String(movement.performedBy)).toBe(String(staff.user._id));
    expect(movement.createdAt).toBeInstanceOf(Date);
  });

  it('accumulates on repeated receipts', async () => {
    await stockIn(staff.auth, w1, 10);
    await stockIn(staff.auth, w1, 15);
    expect(await qtyAt(w1)).toBe(25);
  });

  it.each([
    [0, 'zero'], [-5, 'negative'], [2.5, 'fractional'], ['abc', 'non-numeric'],
  ])('rejects a %s quantity (%s)', async (quantity) => {
    const res = await stockIn(staff.auth, w1, quantity);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(await StockMovement.countDocuments()).toBe(0);
  });

  it('returns 404 for an unknown product', async () => {
    const res = await request(app).post('/api/inventory/stock-in').set(staff.auth)
      .send({ productId: '64b000000000000000000000', warehouseId: String(w1._id), quantity: 5 });
    expect(res.status).toBe(404);
  });

  it('refuses stock movements into an inactive warehouse', async () => {
    w1.isActive = false;
    await w1.save();
    const res = await stockIn(staff.auth, w1, 5);
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/inactive/i);
  });
});

describe('Stock out', () => {
  beforeEach(async () => { await stockIn(admin.auth, w1, 20); });

  it('decreases the balance and records the movement', async () => {
    const res = await stockOut(staff.auth, w1, 8);
    expect(res.status).toBe(201);
    expect(res.body.data.balance).toBe(12);
    expect(await qtyAt(w1)).toBe(12);
    const out = await StockMovement.findOne({ type: 'OUT' });
    expect(out).toMatchObject({ quantity: 8, fromWarehouseName: 'Warehouse A', fromBalanceAfter: 12 });
  });

  it('allows draining stock exactly to zero', async () => {
    const res = await stockOut(staff.auth, w1, 20);
    expect(res.status).toBe(201);
    expect(await qtyAt(w1)).toBe(0);
  });

  it('rejects insufficient stock with 409 and leaves balance + ledger untouched', async () => {
    const before = await StockMovement.countDocuments();
    const res = await stockOut(staff.auth, w1, 21);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('INSUFFICIENT_STOCK');
    expect(res.body.error.details).toEqual({ available: 20, requested: 21 });
    expect(await qtyAt(w1)).toBe(20);
    expect(await StockMovement.countDocuments()).toBe(before);
  });

  it('rejects stock out from a warehouse that never held the product', async () => {
    const res = await stockOut(staff.auth, w2, 1);
    expect(res.status).toBe(409);
    expect(await Inventory.countDocuments({ warehouse: w2._id })).toBe(0);
  });

  it('never goes negative under concurrent stock-outs', async () => {
    // 20 on hand, 30 parallel requests for 1 unit each -> exactly 20 succeed.
    const results = await Promise.all(Array.from({ length: 30 }, () => stockOut(staff.auth, w1, 1)));
    const ok = results.filter((r) => r.status === 201).length;
    const rejected = results.filter((r) => r.status === 409).length;
    expect(ok).toBe(20);
    expect(rejected).toBe(10);
    expect(await qtyAt(w1)).toBe(0);
    expect(await StockMovement.countDocuments({ type: 'OUT' })).toBe(20);
  });
});

describe('Transfers', () => {
  beforeEach(async () => { await stockIn(admin.auth, w1, 50); });

  it('moves stock between warehouses atomically with one ledger entry', async () => {
    const res = await transfer(manager.auth, w1, w2, 30);
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ fromBalance: 20, toBalance: 30 });
    expect(await qtyAt(w1)).toBe(20);
    expect(await qtyAt(w2)).toBe(30);

    const t = await StockMovement.findOne({ type: 'TRANSFER' });
    expect(t).toMatchObject({
      quantity: 30, fromWarehouseName: 'Warehouse A', toWarehouseName: 'Warehouse B',
      fromBalanceAfter: 20, toBalanceAfter: 30,
    });
  });

  it('rejects a transfer exceeding available stock and changes nothing', async () => {
    const res = await transfer(manager.auth, w1, w2, 51);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('INSUFFICIENT_STOCK');
    expect(await qtyAt(w1)).toBe(50);
    expect(await qtyAt(w2)).toBe(0);
    expect(await StockMovement.countDocuments({ type: 'TRANSFER' })).toBe(0);
  });

  it('rejects transferring to the same warehouse', async () => {
    const res = await transfer(manager.auth, w1, w1, 5);
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/different/i);
  });

  it('forbids staff from transferring stock', async () => {
    const res = await transfer(staff.auth, w1, w2, 5);
    expect(res.status).toBe(403);
    expect(await qtyAt(w1)).toBe(50);
  });

  it('keeps total stock constant across concurrent opposing transfers', async () => {
    await stockIn(admin.auth, w2, 50);
    const reqs = [];
    for (let i = 0; i < 10; i += 1) {
      reqs.push(transfer(manager.auth, w1, w2, 7));
      reqs.push(transfer(manager.auth, w2, w1, 7));
    }
    await Promise.all(reqs);
    const a = await qtyAt(w1);
    const b = await qtyAt(w2);
    expect(a).toBeGreaterThanOrEqual(0);
    expect(b).toBeGreaterThanOrEqual(0);
    expect(a + b).toBe(100);
  });
});

describe('Adjustments', () => {
  beforeEach(async () => { await stockIn(admin.auth, w1, 40); });

  const adjust = (auth, newQuantity, reason = 'Cycle count') =>
    request(app).post('/api/inventory/adjust').set(auth)
      .send({ productId: String(product._id), warehouseId: String(w1._id), newQuantity, reason });

  it('sets an absolute quantity and logs the signed change', async () => {
    const res = await adjust(manager.auth, 33);
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ balance: 33, previous: 40, delta: -7 });
    const m = await StockMovement.findOne({ type: 'ADJUSTMENT' });
    expect(m.quantity).toBe(7);
    expect(m.fromWarehouseName).toBe('Warehouse A');
    expect(m.reason).toMatch(/40 → 33/);
  });

  it('requires a reason', async () => {
    const res = await adjust(manager.auth, 30, '');
    expect(res.status).toBe(400);
  });

  it('rejects negative targets and no-op adjustments', async () => {
    expect((await adjust(manager.auth, -1)).status).toBe(400);
    expect((await adjust(manager.auth, 40)).status).toBe(400);
    expect(await qtyAt(w1)).toBe(40);
  });

  it('forbids staff from adjusting stock', async () => {
    expect((await adjust(staff.auth, 10)).status).toBe(403);
  });
});

describe('Fallback mode (no transaction support)', () => {
  beforeEach(async () => {
    setTransactionOverride(false);
    await stockIn(admin.auth, w1, 10);
  });

  it('still blocks overselling via conditional atomic updates', async () => {
    const results = await Promise.all(Array.from({ length: 15 }, () => stockOut(staff.auth, w1, 1)));
    expect(results.filter((r) => r.status === 201)).toHaveLength(10);
    expect(await qtyAt(w1)).toBe(0);
  });

  it('compensates both balances if the ledger write fails mid-transfer', async () => {
    const spy = jest.spyOn(StockMovement, 'create').mockRejectedValueOnce(new Error('simulated ledger failure'));
    const res = await transfer(manager.auth, w1, w2, 4);
    spy.mockRestore();

    expect(res.status).toBe(500);
    expect(await qtyAt(w1)).toBe(10); // decrement rolled back
    expect(await qtyAt(w2)).toBe(0); // increment rolled back
    expect(await StockMovement.countDocuments({ type: 'TRANSFER' })).toBe(0);
  });
});

describe('Transaction mode rollback', () => {
  it('rolls back balances when the ledger write fails inside the transaction', async () => {
    await stockIn(admin.auth, w1, 10);
    const spy = jest.spyOn(StockMovement, 'create').mockRejectedValueOnce(new Error('simulated ledger failure'));
    const res = await transfer(manager.auth, w1, w2, 4);
    spy.mockRestore();
    expect(res.status).toBe(500);
    expect(await qtyAt(w1)).toBe(10);
    expect(await qtyAt(w2)).toBe(0);
  });
});
