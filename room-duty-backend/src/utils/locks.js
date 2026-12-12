import mongoose from 'mongoose';

const locks = new Map();

/** Serializes async operations for the same key (e.g., per room) to prevent balance races. */
export async function withLock(key, fn) {
  const k = String(key);
  const prev = locks.get(k) || Promise.resolve();
  let release;
  const next = new Promise((res) => {
    release = res;
  });
  locks.set(k, prev.then(() => next));
  await prev;
  try {
    return await fn();
  } finally {
    release();
    if (locks.get(k) === next) locks.delete(k);
  }
}

/** Runs `fn(session)` in a MongoDB transaction when supported (replica set), or without a session on standalone DBs. */
export async function withOptionalTransaction(fn) {
  let session = null;
  try {
    session = await mongoose.startSession();
    let result;
    await session.withTransaction(async () => {
      result = await fn(session);
    });
    return result;
  } catch (err) {
    const msg = String(err?.message || '');
    if (
      err?.code === 20 ||
      msg.includes('Transaction numbers are only allowed on a replica set') ||
      msg.includes('sessions are not supported')
    ) {
      return fn(null);
    }
    throw err;
  } finally {
    if (session) await session.endSession().catch(() => {});
  }
}
