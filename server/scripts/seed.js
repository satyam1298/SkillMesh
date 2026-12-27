import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { DEMO_ADMIN_EMAIL, DEMO_PASSWORD, DEMO_SRE_EMAIL, seedDatabase } from './seedData.js';

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/infrapulse';
const shouldReset = process.argv.includes('--reset');

async function main() {
  await connectDB(MONGODB_URI);
  const { seeded } = await seedDatabase({ reset: shouldReset });
  console.log(
    seeded
      ? `Seeded Admin (${DEMO_ADMIN_EMAIL}) and SRE (${DEMO_SRE_EMAIL}) with password ${DEMO_PASSWORD}`
      : 'Seed already present. Run with --reset to recreate demo topology.'
  );
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error('Seed failed:', err.message);
  process.exit(1);
});
