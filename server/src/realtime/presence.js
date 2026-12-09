// Tracks which players of each game currently have at least one connected socket, so the
// opponent can see "disconnected" + a countdown, and so the 60 s claim-win rule is enforced.
const games = new Map(); // gameId -> { w: { sockets:Set, since:number|null }, b: {...} }

function entry(gameId) {
  let g = games.get(gameId);
  if (!g) {
    g = { w: { sockets: new Set(), since: null }, b: { sockets: new Set(), since: null } };
    games.set(gameId, g);
  }
  return g;
}

/** Returns true if the player was previously disconnected (i.e. this is a reconnect). */
export function connect(gameId, color, socketId) {
  const side = entry(gameId)[color];
  const wasAway = side.sockets.size === 0 && side.since !== null;
  side.sockets.add(socketId);
  side.since = null;
  return wasAway;
}

/** Returns the disconnect timestamp if this was the player's last socket, else null. */
export function disconnect(gameId, color, socketId) {
  const side = entry(gameId)[color];
  side.sockets.delete(socketId);
  if (side.sockets.size === 0 && side.since === null) {
    side.since = Date.now();
    return side.since;
  }
  return null;
}

export function status(gameId) {
  const g = games.get(gameId);
  const one = (s) => ({ connected: Boolean(s && s.sockets.size), since: s?.since ?? null });
  return { w: one(g?.w), b: one(g?.b) };
}

export function disconnectedSince(gameId, color) {
  const s = games.get(gameId)?.[color];
  if (!s) return null;
  return s.sockets.size === 0 ? s.since : null;
}

export function forget(gameId) {
  games.delete(gameId);
}
