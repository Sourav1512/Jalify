import mongoose from 'mongoose';
import { env } from './env.js';

let memoryServer = null;
const SERVER_SELECTION_TIMEOUT_MS = 30000;
const CONNECTION_STATUSES = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

export function getDatabaseStatus(readyState = mongoose.connection.readyState) {
  return { status: CONNECTION_STATUSES[readyState] || 'unknown' };
}

function redactMongoUriSecrets(message, uri) {
  let safeMessage = String(message || '');
  try {
    const parsed = new URL(uri);
    const credentials = [parsed.username, parsed.password];
    for (const credential of credentials) {
      if (credential) {
        safeMessage = safeMessage.split(credential).join('[redacted]');
        try {
          const decoded = decodeURIComponent(credential);
          if (decoded) safeMessage = safeMessage.split(decoded).join('[redacted]');
        } catch {
          safeMessage = safeMessage.split(credential).join('[redacted]');
        }
      }
    }
  } catch {
    // Keep diagnostics available even if an invalid URI cannot be parsed.
  }
  return safeMessage
    .replace(/mongodb(?:\+srv)?:\/\/[^\s"'<>]+/gi, '[redacted MongoDB URI]')
    .slice(0, 2000);
}

export function formatMongoConnectionError(error, uri = env.mongodbUri) {
  const topology = error?.reason || mongoose.connection.getClient()?.topology?.description;
  const servers = topology?.servers
    ? Array.from(topology.servers.values(), (server) => ({
        address: server.address,
        type: server.type,
        errorName: server.error?.name || null,
        errorCode: server.error?.code || server.error?.codeName || null,
        errorMessage: server.error?.message
          ? redactMongoUriSecrets(server.error.message, uri)
          : null,
      }))
    : [];

  return {
    name: error?.name || 'Error',
    message: redactMongoUriSecrets(error?.message, uri),
    serverSelectionTimeoutMS: SERVER_SELECTION_TIMEOUT_MS,
    topologyType: topology?.type || null,
    replicaSet: topology?.setName || null,
    servers,
  };
}

export async function connectDatabase(customUri = null) {
  mongoose.set('strictQuery', true);

  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  let uri = customUri || env.mongodbUri;

  if (!customUri && env.useInMemoryDb) {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    uri = memoryServer.getUri();
    console.log('[DB] Using in-memory MongoDB instance for local evaluation');
  }

  await mongoose.connect(uri, {
    autoIndex: true,
    serverSelectionTimeoutMS: SERVER_SELECTION_TIMEOUT_MS,
  });

  return mongoose.connection;
}

export async function disconnectDatabase() {
  try {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  } finally {
    if (memoryServer) {
      const currentMemoryServer = memoryServer;
      memoryServer = null;
      await currentMemoryServer.stop();
    }
  }
}

export async function supportsTransactions() {
  try {
    const admin = mongoose.connection.db.admin();
    const info = await admin.command({ hello: 1 });
    return Boolean(info.setName || info.msg === 'isdbgrid');
  } catch {
    return false;
  }
}

export async function withOptionalTransaction(fn) {
  const canTransact = await supportsTransactions();
  if (!canTransact) {
    return fn(null);
  }
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await fn(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}
