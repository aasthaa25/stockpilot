const User = require('../models/User');
const Product = require('../models/Product');
const Warehouse = require('../models/Warehouse');
const Inventory = require('../models/Inventory');
const StockMovement = require('../models/StockMovement');
const inventory = require('../services/inventory.service');

/**
 * Demo credentials (documented in README). These are throwaway demo accounts
 * for local evaluation only — change or remove them for any real deployment.
 */
const DEMO_USERS = [
  { name: 'Aarav Mehta', email: 'admin@stockpilot.dev', password: 'Admin@12345', role: 'admin' },
  { name: 'Priya Sharma', email: 'manager@stockpilot.dev', password: 'Manager@12345', role: 'manager' },
  { name: 'Rohan Verma', email: 'staff@stockpilot.dev', password: 'Staff@12345', role: 'staff' },
];

const WAREHOUSES = [
  { code: 'MUM-01', name: 'Mumbai Central DC', city: 'Mumbai', address: 'Plot 14, MIDC Andheri East, Mumbai 400093', capacity: 12000, contactName: 'Neha Kulkarni' },
  { code: 'BLR-01', name: 'Bengaluru Tech Hub', city: 'Bengaluru', address: '22 Electronic City Phase 1, Bengaluru 560100', capacity: 9000, contactName: 'Karthik Rao' },
  { code: 'DEL-01', name: 'Delhi North Fulfilment', city: 'New Delhi', address: 'B-7 Okhla Industrial Area Phase II, New Delhi 110020', capacity: 8000, contactName: 'Simran Kaur' },
  { code: 'CHN-01', name: 'Chennai Port Facility', city: 'Chennai', address: '5 Ennore High Road, Chennai 600057', capacity: 6000, contactName: 'Arjun Iyer' },
];

// [sku, name, category, price (INR), reorderThreshold, unit, description]
const PRODUCTS = [
  ['ELC-LAP-001', 'ThinkBook 14 Laptop (i5, 16GB)', 'Electronics', 62999, 15, 'pcs', '14" business laptop, Intel Core i5, 16GB RAM, 512GB SSD.'],
  ['ELC-MON-002', '27" QHD IPS Monitor', 'Electronics', 18499, 20, 'pcs', '27-inch 2560×1440 IPS display with USB-C power delivery.'],
  ['ELC-KBD-003', 'Mechanical Keyboard (TKL)', 'Electronics', 4299, 30, 'pcs', 'Tenkeyless mechanical keyboard, brown switches.'],
  ['ELC-MSE-004', 'Wireless Ergonomic Mouse', 'Electronics', 1899, 40, 'pcs', 'Vertical ergonomic mouse, 2.4GHz + Bluetooth.'],
  ['ELC-HDP-005', 'Noise-Cancelling Headset', 'Electronics', 7999, 20, 'pcs', 'Over-ear ANC headset with boom mic for call centres.'],
  ['ELC-DOC-006', 'USB-C Docking Station', 'Electronics', 11999, 15, 'pcs', 'Dual 4K display dock, 100W pass-through charging.'],
  ['NET-RTR-001', 'Enterprise Wi-Fi 6 Access Point', 'Networking', 14999, 10, 'pcs', 'Ceiling-mount Wi-Fi 6 AP, PoE powered.'],
  ['NET-SWT-002', '24-Port Gigabit PoE Switch', 'Networking', 27999, 6, 'pcs', 'Managed L2 switch with 24 PoE+ ports.'],
  ['NET-CBL-003', 'Cat6 Patch Cable 3m', 'Networking', 249, 200, 'pcs', 'Snagless Cat6 UTP patch cable, 3 metres.'],
  ['NET-FWL-004', 'Next-Gen Firewall Appliance', 'Networking', 84999, 4, 'pcs', 'SMB firewall with IPS and SD-WAN.'],
  ['OFF-PPR-001', 'A4 Copier Paper (500 sheets)', 'Office Supplies', 329, 150, 'ream', '75 GSM multipurpose copier paper.'],
  ['OFF-PEN-002', 'Gel Pen Box (Blue, 20)', 'Office Supplies', 199, 80, 'box', 'Smooth-writing 0.5mm gel pens.'],
  ['OFF-NTB-003', 'Spiral Notebook A5', 'Office Supplies', 89, 120, 'pcs', '200-page ruled spiral notebook.'],
  ['OFF-STP-004', 'Heavy-Duty Stapler', 'Office Supplies', 649, 25, 'pcs', 'Staples up to 100 sheets.'],
  ['FUR-CHR-001', 'Ergonomic Office Chair', 'Furniture', 13499, 10, 'pcs', 'Mesh back, adjustable lumbar and 4D armrests.'],
  ['FUR-DSK-002', 'Sit-Stand Desk (Electric)', 'Furniture', 32999, 5, 'pcs', 'Dual-motor height adjustable desk, 140×70cm.'],
  ['FUR-CAB-003', 'Steel Filing Cabinet (4 Drawer)', 'Furniture', 9799, 6, 'pcs', 'Lockable 4-drawer vertical cabinet.'],
  ['PKG-BOX-001', 'Corrugated Box 18×12×12"', 'Packaging', 42, 500, 'pcs', '5-ply shipping carton.'],
  ['PKG-TPE-002', 'BOPP Packing Tape 48mm', 'Packaging', 65, 300, 'roll', 'Clear tape, 65 metres per roll.'],
  ['PKG-BWR-003', 'Bubble Wrap Roll 1m×50m', 'Packaging', 1150, 30, 'roll', 'Protective air-bubble wrap.'],
  ['SAF-HLM-001', 'Industrial Safety Helmet', 'Safety Equipment', 549, 50, 'pcs', 'ISI-marked HDPE helmet with ratchet.'],
  ['SAF-GLV-002', 'Cut-Resistant Gloves (Pair)', 'Safety Equipment', 299, 100, 'pair', 'Level 5 cut protection.'],
  ['SAF-VST-003', 'High-Visibility Vest', 'Safety Equipment', 249, 60, 'pcs', 'Reflective class 2 safety vest.'],
  ['SAF-EXT-004', 'Fire Extinguisher 4kg (ABC)', 'Safety Equipment', 2199, 12, 'pcs', 'Dry chemical powder extinguisher.'],
];

const LOW_STOCK_SKUS = ['ELC-DOC-006', 'NET-FWL-004', 'OFF-PEN-002', 'FUR-DSK-002', 'SAF-EXT-004'];
const OUT_OF_STOCK_SKUS = ['ELC-HDP-005', 'PKG-BWR-003', 'FUR-CAB-003'];

const CUSTOMERS = ['Infosys Pune', 'Zomato HQ', 'Tata Projects', 'Razorpay', 'Apollo Hospitals', 'Swiggy Instamart', 'Byju’s Campus', 'L&T Construction'];
const SUPPLIERS = ['Redington India', 'Ingram Micro', 'Godrej Interio', 'Navneet Supplies', 'Karam Safety', 'Packwell Industries'];

/** Deterministic PRNG so the demo data is identical on every seed. */
function mulberry32(a) {
  return function rand() {
    /* eslint-disable no-bitwise, no-param-reassign */
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    /* eslint-enable */
  };
}

async function seed({ log = () => {} } = {}) {
  await Promise.all([
    User.deleteMany({}), Product.deleteMany({}), Warehouse.deleteMany({}),
    Inventory.deleteMany({}), StockMovement.deleteMany({}),
  ]);

  const users = [];
  for (const u of DEMO_USERS) users.push(await User.create(u)); // eslint-disable-line no-await-in-loop
  const [admin, manager, staff] = users;
  const warehouses = await Warehouse.insertMany(WAREHOUSES);
  const products = await Product.insertMany(
    PRODUCTS.map(([sku, name, category, price, reorderThreshold, unit, description]) => ({
      sku, name, category, price, reorderThreshold, unit, description, createdBy: admin._id,
    }))
  );
  log(`Created ${users.length} users, ${warehouses.length} warehouses, ${products.length} products`);

  const rand = mulberry32(20261212);
  const pick = (arr) => arr[Math.floor(rand() * arr.length)];
  const int = (min, max) => Math.floor(rand() * (max - min + 1)) + min;
  const now = Date.now();
  const DAY = 86_400_000;
  const dated = []; // [movementId, Date]
  const ref = (prefix) => `${prefix}-${int(10000, 99999)}`;

  const track = (result, daysAgo) => {
    const jitter = int(8, 19) * 3_600_000 + int(0, 59) * 60_000;
    const start = new Date(now - daysAgo * DAY);
    start.setHours(0, 0, 0, 0);
    dated.push([result.movement._id, new Date(Math.min(start.getTime() + jitter, now - 60_000))]);
  };

  // 1) Opening stock: each product received into 2–3 warehouses, 20–28 days ago.
  for (const p of products) {
    const homes = [...warehouses].sort(() => rand() - 0.5).slice(0, int(2, 3));
    for (const w of homes) {
      const qty = Math.max(5, Math.round(p.reorderThreshold * (0.8 + rand() * 1.6)));
      // eslint-disable-next-line no-await-in-loop
      const r = await inventory.stockIn(
        { productId: p._id, warehouseId: w._id, quantity: qty, reason: `Opening stock — PO from ${pick(SUPPLIERS)}`, reference: ref('PO') },
        pick([admin, manager])
      );
      track(r, int(20, 28));
    }
  }

  // 2) Day-to-day activity across the last 14 days.
  for (let day = 13; day >= 1; day -= 1) {
    const ops = int(5, 9);
    for (let i = 0; i < ops; i += 1) {
      const p = pick(products);
      // eslint-disable-next-line no-await-in-loop
      const stock = await Inventory.find({ product: p._id, quantity: { $gt: 0 } }).lean();
      const roll = rand();
      try {
        if (roll < 0.45 && stock.length) {
          const s = pick(stock);
          const qty = Math.max(1, Math.floor(s.quantity * (0.05 + rand() * 0.2)));
          // eslint-disable-next-line no-await-in-loop
          track(await inventory.stockOut({ productId: p._id, warehouseId: s.warehouse, quantity: qty, reason: `Sales order — ${pick(CUSTOMERS)}`, reference: ref('SO') }, pick(users)), day);
        } else if (roll < 0.75) {
          const w = pick(warehouses);
          const qty = Math.max(2, Math.round(p.reorderThreshold * (0.3 + rand() * 0.6)));
          // eslint-disable-next-line no-await-in-loop
          track(await inventory.stockIn({ productId: p._id, warehouseId: w._id, quantity: qty, reason: `Replenishment — ${pick(SUPPLIERS)}`, reference: ref('PO') }, pick(users)), day);
        } else if (roll < 0.92 && stock.length) {
          const s = pick(stock);
          const dest = pick(warehouses.filter((w) => String(w._id) !== String(s.warehouse)));
          const qty = Math.max(1, Math.floor(s.quantity * (0.1 + rand() * 0.25)));
          // eslint-disable-next-line no-await-in-loop
          track(await inventory.transferStock({ productId: p._id, fromWarehouseId: s.warehouse, toWarehouseId: dest._id, quantity: qty, reason: 'Rebalancing regional stock', reference: ref('TR') }, pick([admin, manager])), day);
        } else if (stock.length) {
          const s = pick(stock);
          const newQuantity = Math.max(0, s.quantity - int(1, 3));
          if (newQuantity !== s.quantity) {
            // eslint-disable-next-line no-await-in-loop
            track(await inventory.adjustStock({ productId: p._id, warehouseId: s.warehouse, newQuantity, reason: pick(['Cycle count correction', 'Damaged in handling', 'Quality inspection reject']), reference: ref('CC') }, manager), day);
          }
        }
      } catch {
        // Ignore rare random collisions (e.g. zero-change adjustment); seeding continues.
      }
    }
  }

  // 3) Shape the alert scenarios deterministically (recent sales draining stock).
  const drainTo = async (product, target) => {
    const rows = await Inventory.find({ product: product._id, quantity: { $gt: 0 } }).sort({ quantity: 1 }).lean();
    let total = rows.reduce((s, r) => s + r.quantity, 0);
    for (const r of rows) {
      if (total <= target) break;
      const qty = Math.min(r.quantity, total - target);
      // eslint-disable-next-line no-await-in-loop
      const res = await inventory.stockOut({ productId: product._id, warehouseId: r.warehouse, quantity: qty, reason: `Bulk order — ${pick(CUSTOMERS)}`, reference: ref('SO') }, staff);
      track(res, int(0, 1));
      total -= qty;
    }
  };
  for (const p of products) {
    if (OUT_OF_STOCK_SKUS.includes(p.sku)) await drainTo(p, 0); // eslint-disable-line no-await-in-loop
    if (LOW_STOCK_SKUS.includes(p.sku)) await drainTo(p, Math.max(1, Math.floor(p.reorderThreshold * 0.5))); // eslint-disable-line no-await-in-loop
  }

  // Backdate ledger entries so history and trend charts look realistic.
  // (Raw collection update: createdAt is immutable through Mongoose by design.)
  await StockMovement.collection.bulkWrite(
    dated.map(([_id, createdAt]) => ({ updateOne: { filter: { _id }, update: { $set: { createdAt } } } }))
  );
  log(`Recorded ${dated.length} stock movements`);

  return { users, warehouses, products, movements: dated.length };
}

module.exports = { seed, DEMO_USERS };
