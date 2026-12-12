/* Seeds the database at MONGODB_URI with demo data. WARNING: wipes existing StockPilot collections. */
const mongoose = require('mongoose');
const { MONGODB_URI } = require('../src/config/env');
const { connectDB } = require('../src/config/db');
const { seed, DEMO_USERS } = require('../src/seed/seedData');

(async () => {
  if (!MONGODB_URI) {
    console.error('MONGODB_URI is not set. Add it to server/.env (see .env.example).\n'
      + 'Tip: without a URI, `npm run dev` starts an in-memory database that is seeded automatically.');
    process.exit(1);
  }
  await connectDB(MONGODB_URI);
  console.log('Seeding database… (existing StockPilot data will be replaced)');
  await seed({ log: (m) => console.log(`  • ${m}`) });
  console.log('\nDone. Demo logins:');
  DEMO_USERS.forEach((u) => console.log(`  ${u.role.padEnd(8)} ${u.email}  /  ${u.password}`));
  await mongoose.disconnect();
})().catch(async (err) => {
  console.error('Seed failed:', err);
  await mongoose.disconnect();
  process.exit(1);
});
