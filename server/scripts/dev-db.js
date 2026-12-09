// Local MongoDB for development: a single-node REPLICA SET (needed for transactions) on
// port 27017, with data persisted in server/.mongo-data. Downloads mongod on first run.
// Usage: npm run db   (leave it running, then npm run seed / npm run dev in another terminal)
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const dbPath = join(dirname(fileURLToPath(import.meta.url)), '..', '.mongo-data');
mkdirSync(dbPath, { recursive: true });

const replSet = await MongoMemoryReplSet.create({
  replSet: { name: 'rs0', count: 1, storageEngine: 'wiredTiger' },
  instanceOpts: [{ port: 27017, dbPath }],
});
console.log(`[db] MongoDB replica set ready: ${replSet.getUri('chess')}`);
console.log('[db] Press Ctrl+C to stop.');

const stop = async () => {
  await replSet.stop({ doCleanup: false });
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
