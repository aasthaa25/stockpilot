const mongoose = require('mongoose');

let transactionsSupported = false;
let transactionOverride = null; // tests can force the fallback path

/**
 * Connects to MongoDB and detects whether multi-document transactions are
 * available (requires a replica set or sharded cluster, e.g. MongoDB Atlas).
 */
async function connectDB(uri) {
  mongoose.set('strictQuery', true);
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  transactionsSupported = await detectTransactionSupport();
  return mongoose.connection;
}

async function detectTransactionSupport() {
  try {
    const hello = await mongoose.connection.db.admin().command({ hello: 1 });
    return Boolean(hello.setName) || hello.msg === 'isdbgrid';
  } catch {
    return false;
  }
}

function supportsTransactions() {
  if (transactionOverride !== null) return transactionOverride;
  return transactionsSupported;
}

function setTransactionOverride(value) {
  transactionOverride = value;
}

async function disconnectDB() {
  await mongoose.disconnect();
}

module.exports = { connectDB, disconnectDB, supportsTransactions, setTransactionOverride };
