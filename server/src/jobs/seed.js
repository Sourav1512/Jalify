import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { ensureInitialSeedData } from './seedData.js';

async function runSeed() {
  await connectDatabase();
  await ensureInitialSeedData();
  console.log('[Jalify Seed] Internships, active recruitment drive, and 60-question aptitude bank seeded.');
  await disconnectDatabase();
}

runSeed().catch((err) => {
  console.error('[Jalify Seed Error]', err);
  process.exit(1);
});
