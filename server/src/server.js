import { connectDatabase, disconnectDatabase } from './config/db.js';
import { env, validatePaymentConfiguration } from './config/env.js';
import { createApp } from './app.js';
import { ensureInitialSeedData } from './jobs/seedData.js';

async function startServer() {
  validatePaymentConfiguration();
  await connectDatabase();
  await ensureInitialSeedData();

  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(`[Jalify API] Listening on http://localhost:${env.port} (${env.nodeEnv})`);
  });

  const shutdown = async () => {
    console.log('[Jalify API] Shutting down...');
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startServer().catch((err) => {
  console.error('[Jalify API] Startup failed:', err);
  process.exit(1);
});
