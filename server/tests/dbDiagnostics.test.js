import { describe, expect, it } from 'vitest';
import { formatMongoConnectionError, getDatabaseStatus } from '../src/config/db.js';

describe('health database status', () => {
  it.each([
    [1, 'connected'],
    [2, 'connecting'],
    [0, 'disconnected'],
    [3, 'disconnecting'],
  ])('maps Mongoose readyState %i to %s', (readyState, status) => {
    expect(getDatabaseStatus(readyState)).toEqual({ status });
  });
});

describe('MongoDB connection diagnostics', () => {
  it('reports server-selection topology while redacting URI credentials', () => {
    const uri = 'mongodb+srv://test-user:test-password@cluster.example.test/jalify';
    const error = {
      name: 'MongooseServerSelectionError',
      message: `Connection failed for ${uri}`,
      reason: {
        type: 'ReplicaSetNoPrimary',
        setName: 'atlas-test-shard-0',
        servers: new Map([
          [
            'node.example.test:27017',
            {
              address: 'node.example.test:27017',
              type: 'Unknown',
              error: {
                name: 'MongoNetworkError',
                code: 'ECONNRESET',
                message: `TLS connection failed using ${uri}`,
              },
            },
          ],
        ]),
      },
    };

    const diagnostics = formatMongoConnectionError(error, uri);

    expect(diagnostics).toMatchObject({
      name: 'MongooseServerSelectionError',
      serverSelectionTimeoutMS: 30000,
      topologyType: 'ReplicaSetNoPrimary',
      replicaSet: 'atlas-test-shard-0',
      servers: [
        {
          address: 'node.example.test:27017',
          type: 'Unknown',
          errorName: 'MongoNetworkError',
          errorCode: 'ECONNRESET',
        },
      ],
    });
    expect(JSON.stringify(diagnostics)).not.toContain('test-user');
    expect(JSON.stringify(diagnostics)).not.toContain('test-password');
    expect(JSON.stringify(diagnostics)).toContain('[redacted MongoDB URI]');
  });
});
