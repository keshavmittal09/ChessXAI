// One ticker for all live games (PS02 §12): every 250 ms it checks the next deadline of each
// tracked game. A player who closes the tab still loses on time, and an unstarted game aborts.
import { Game } from '../models/Game.js';
import { env } from '../config/env.js';
import { nextDeadline } from './clock.service.js';

const deadlines = new Map(); // gameId -> { at, kind }
let timer = null;

export function track(game) {
  const id = String(game._id);
  const d = game.mode === 'AI' ? null : nextDeadline(game, env.abortWindowMs);
  if (d) deadlines.set(id, d);
  else deadlines.delete(id);
}

export function untrack(gameId) {
  deadlines.delete(String(gameId));
}

export function trackedCount() {
  return deadlines.size;
}

/** Re-arms deadlines for every live game after a server restart. */
export async function loadLiveGames() {
  const games = await Game.find({ status: { $in: ['WAITING', 'ACTIVE'] }, mode: { $ne: 'AI' } });
  games.forEach(track);
  return games.length;
}

export function startTicker(onDue, intervalMs = 250) {
  stopTicker();
  timer = setInterval(() => {
    const now = Date.now();
    for (const [id, d] of deadlines) {
      if (d.at <= now) {
        deadlines.delete(id);
        Promise.resolve(onDue(id)).catch((err) => console.error('[ticker]', id, err.message));
      }
    }
  }, intervalMs);
  timer.unref?.();
}

export function stopTicker() {
  if (timer) clearInterval(timer);
  timer = null;
}
