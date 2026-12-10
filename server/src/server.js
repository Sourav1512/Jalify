import {
  connectDatabase,
  disconnectDatabase,
  formatMongoConnectionError,
} from './config/db.js';
import {
  env,
  validatePaymentConfiguration,
  validateProductionConfiguration,
} from './config/env.js';
import { createApp } from './app.js';
import { ensureInitialSeedData } from './jobs/seedData.js';
import { verifyEmailTransport } from './services/emailService.js';

async function startServer() {
  validatePaymentConfiguration();
  validateProductionConfiguration();
  await verifyEmailTransport();
  await connectDatabase();
  await ensureInitialSeedData();

  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(`[Jalify API] Listening on port ${env.port} (${env.nodeEnv})`);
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

startServer().catch(async (err) => {
  if (err?.name === 'MongooseServerSelectionError') {
    console.error(
      '[Jalify API] MongoDB connection diagnostics:',
      JSON.stringify(formatMongoConnectionError(err))
    );
  } else {
    console.error('[Jalify API] Startup failed:', err?.name || 'Error', err?.message || '');
  }
  try {
    await disconnectDatabase();
  } catch {
    console.error('[Jalify API] Database cleanup after startup failure did not complete.');
  }
  process.exitCode = 1;
});
