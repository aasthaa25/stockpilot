const mongoose = require('mongoose');
const { MongoMemoryReplSet } = require('mongodb-memory-server');
const { connectDB } = require('../src/config/db');
const { signToken } = require('../src/services/auth.service');
const User = require('../src/models/User');
const Product = require('../src/models/Product');
const Warehouse = require('../src/models/Warehouse');

let replSet;

/** Single-node replica set so the real transaction path is exercised. */
async function startDb() {
  replSet = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  await connectDB(replSet.getUri('stockpilot_test'));
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
}

async function stopDb() {
  await mongoose.disconnect();
  if (replSet) await replSet.stop();
}

async function clearDb() {
  const { collections } = mongoose.connection;
  await Promise.all(Object.values(collections).map((c) => c.deleteMany({})));
}

let userCounter = 0;
async function createUser(role = 'staff', overrides = {}) {
  userCounter += 1;
  const user = await User.create({
    name: `${role} user ${userCounter}`,
    email: `${role}${userCounter}@test.dev`,
    password: 'Password123',
    role,
    ...overrides,
  });
  return { user, token: signToken(user), auth: { Authorization: `Bearer ${signToken(user)}` } };
}

async function createFixtures() {
  const product = await Product.create({ sku: 'TEST-001', name: 'Test Widget', category: 'Testing', price: 100, reorderThreshold: 10 });
  const [w1, w2] = await Warehouse.insertMany([
    { code: 'WH-A', name: 'Warehouse A', city: 'Mumbai' },
    { code: 'WH-B', name: 'Warehouse B', city: 'Pune' },
  ]);
  return { product, w1, w2 };
}

module.exports = { startDb, stopDb, clearDb, createUser, createFixtures };
