// Per-game in-memory async queue: handlers for the same gameId run strictly one at a time,
// so two quick events can't corrupt state. Limitation: this only serialises within ONE
// Node process. With several instances you'd need a distributed lock (e.g. Redis) or
// sticky routing by gameId; the conditional DB update in applyMove is the safety net.

const tails = new Map();

export function withGameLock(gameId, fn) {
  const key = String(gameId);
  const prev = tails.get(key) ?? Promise.resolve();
  const run = prev.then(fn, fn);
  const tail = run.catch(() => {}).finally(() => {
    if (tails.get(key) === tail) tails.delete(key);
  });
  tails.set(key, tail);
  return run;
}
