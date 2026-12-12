const app = require('./app');
const env = require('./config/env');
const { connectDB, supportsTransactions } = require('./config/db');

async function start() {
  let uri = env.MONGODB_URI;
  let memoryServer = null;

  if (!uri || env.USE_MEMORY_DB) {
    // Zero-setup demo mode: spin up an in-memory single-node replica set
    // (so transactions work) and seed it with demo data. Data resets on restart.
    // eslint-disable-next-line global-require
    const { MongoMemoryReplSet } = require('mongodb-memory-server');
    console.log('[db] No MONGODB_URI provided (or USE_MEMORY_DB=true) — starting in-memory MongoDB replica set…');
    memoryServer = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
    uri = memoryServer.getUri('stockpilot');
  }

  await connectDB(uri);
  console.log(`[db] Connected. Multi-document transactions: ${supportsTransactions() ? 'ENABLED' : 'unavailable (using compensation fallback)'}`);

  if (memoryServer) {
    // eslint-disable-next-line global-require
    const { seed } = require('./seed/seedData');
    await seed();
    console.log('[db] In-memory database seeded with demo data.');
  }

  const server = app.listen(env.PORT, () => {
    console.log(`[api] StockPilot API listening on http://localhost:${env.PORT}/api`);
  });

  const shutdown = async () => {
    server.close();
    const mongoose = require('mongoose'); // eslint-disable-line global-require
    await mongoose.disconnect();
    if (memoryServer) await memoryServer.stop();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((err) => {
  console.error('[startup] Failed to start server:', err.message);
  process.exit(1);
});
