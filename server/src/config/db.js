import mongoose from 'mongoose';
import { env } from './env.js';

let transactionsSupported = false;

export async function connectDb(uri = env.mongoUri) {
  mongoose.set('strictQuery', true);
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
  const hello = await mongoose.connection.db.admin().command({ hello: 1 });
  transactionsSupported = Boolean(hello.setName || hello.msg === 'isdbgrid');
  if (!transactionsSupported) {
    console.warn('[db] MongoDB is standalone: transactions disabled. Use a replica set (npm run db / Atlas).');
  }
  return mongoose.connection;
}

/**
 * Runs fn inside a MongoDB transaction when the deployment supports it.
 * fn receives the session (or null) and must pass it to every write.
 */
export async function withTransaction(fn) {
  if (!transactionsSupported) return fn(null);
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
