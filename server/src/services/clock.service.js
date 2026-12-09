// Server-owned clocks (PS02 §12, hint 2): we store remaining time + the server timestamp
// of the last state change, never a ticking number. Clients render from snapshots.

/**
 * Clocks only run once both sides have made their first move (Lichess convention).
 * Plies 0 and 1 are covered by the abort window instead.
 */
export function isClockRunning(game) {
  return game.status === 'ACTIVE' && game.moves.length >= 2;
}

/** Remaining time for both sides at `now`, computed purely from server timestamps. */
export function clocksAt(game, now = Date.now()) {
  const w = game.clocks.wMs;
  const b = game.clocks.bMs;
  if (!isClockRunning(game)) return { w, b };
  const elapsed = now - new Date(game.clocks.lastMoveAt).getTime();
  return game.turn === 'w' ? { w: w - elapsed, b } : { w, b: b - elapsed };
}

/**
 * Clock update for a move by `mover` at `now`.
 * Returns { clocks, flagged } — flagged=true means the mover ran out before moving.
 */
export function clockAfterMove(game, mover, now = Date.now()) {
  const key = mover === 'w' ? 'wMs' : 'bMs';
  const next = { wMs: game.clocks.wMs, bMs: game.clocks.bMs, lastMoveAt: new Date(now) };
  if (isClockRunning(game)) {
    const elapsed = now - new Date(game.clocks.lastMoveAt).getTime();
    const left = game.clocks[key] - elapsed;
    if (left <= 0) return { clocks: { ...next, [key]: 0 }, flagged: true };
    next[key] = left + game.timeControl.incMs;
  }
  return { clocks: next, flagged: false };
}

/**
 * Next server-side deadline for a live game, used by the ticker so a player who closes
 * the tab still loses on time (or the game aborts if nobody moved).
 * @returns {{ at: number, kind: 'ABORT' | 'TIMEOUT' } | null}
 */
export function nextDeadline(game, abortWindowMs) {
  if (!['WAITING', 'ACTIVE'].includes(game.status)) return null;
  const last = new Date(game.clocks.lastMoveAt ?? game.createdAt).getTime();
  if (game.moves.length < 2) return { at: last + abortWindowMs, kind: 'ABORT' };
  const remaining = game.turn === 'w' ? game.clocks.wMs : game.clocks.bMs;
  return { at: last + remaining, kind: 'TIMEOUT' };
}
