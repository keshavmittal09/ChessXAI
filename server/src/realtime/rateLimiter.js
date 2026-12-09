// Per-socket sliding-window limiter (PS02 §14: max 10 moves/s, 2 chat messages/s).
export const LIMITS = { move: 10, chat: 2, action: 5, queue: 3 };

export function allow(socket, kind) {
  const now = Date.now();
  const store = (socket.data.rate ??= {});
  const hits = (store[kind] ??= []);
  while (hits.length && now - hits[0] > 1000) hits.shift();
  if (hits.length >= (LIMITS[kind] ?? 5)) return false;
  hits.push(now);
  return true;
}
