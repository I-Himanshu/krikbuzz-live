import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { seedDatabase } from './seedDatabase.js';

dotenv.config({ path: new URL('../../../.env', import.meta.url) });

async function main() {
  const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/krikbuzz_live';
  await mongoose.connect(mongoUri);
  const summary = await seedDatabase();
  console.log('Seed complete:', summary);
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error('Seed failed:', err.message);
  process.exit(1);
});
