// Matchmaking queue (PS02 PLAY-1): one queue per time control; the acceptable rating gap
// starts at ±100 and widens by 50 every 10 s, capping at ±400 after 60 s.
import { parseTimeControl } from '../utils/timeControl.js';

export const BASE_BAND = 100;
export const BAND_STEP = 50;
export const BAND_STEP_MS = 10_000;
export const MAX_BAND = 400;
export const SUGGEST_AI_AFTER_MS = 60_000;

const entries = new Map(); // userId -> { userId, username, rating, timeControl, rated, joinedAt }

export function bandFor(entry, now = Date.now()) {
  const steps = Math.floor((now - entry.joinedAt) / BAND_STEP_MS);
  return Math.min(MAX_BAND, BASE_BAND + BAND_STEP * steps);
}

export function join({ userId, username, ratings, timeControl, rated }, now = Date.now()) {
  const tc = parseTimeControl(timeControl);
  if (!tc) throw new Error('Unknown time control');
  const entry = {
    userId: String(userId),
    username,
    rating: ratings[tc.category],
    timeControl: tc.label,
    rated: Boolean(rated),
    joinedAt: now,
  };
  entries.set(entry.userId, entry); // re-joining (e.g. from a second tab) replaces the old entry
  return entry;
}

export function leave(userId) {
  return entries.delete(String(userId));
}

export function has(userId) {
  return entries.has(String(userId));
}

export function size() {
  return entries.size;
}

export function status(userId, now = Date.now()) {
  const e = entries.get(String(userId));
  if (!e) return null;
  const waitedMs = now - e.joinedAt;
  return { timeControl: e.timeControl, rated: e.rated, waitedMs, band: bandFor(e, now), suggestAI: waitedMs >= SUGGEST_AI_AFTER_MS };
}

/**
 * Pairs waiting players. Two players match when they want the same time control and
 * rated flag, and their gap fits inside BOTH of their current bands. Longest waiters
 * are served first. Matched entries are removed. Pure apart from the queue itself.
 * @returns {Array<[entry, entry]>}
 */
export function findMatches(now = Date.now()) {
  const waiting = [...entries.values()].sort((a, b) => a.joinedAt - b.joinedAt);
  const used = new Set();
  const pairs = [];
  for (const a of waiting) {
    if (used.has(a.userId)) continue;
    let best = null;
    for (const b of waiting) {
      if (b.userId === a.userId || used.has(b.userId)) continue;
      if (b.timeControl !== a.timeControl || b.rated !== a.rated) continue;
      const gap = Math.abs(a.rating - b.rating);
      if (gap > Math.min(bandFor(a, now), bandFor(b, now))) continue;
      if (!best || gap < Math.abs(a.rating - best.rating)) best = b;
    }
    if (best) {
      used.add(a.userId);
      used.add(best.userId);
      pairs.push([a, best]);
    }
  }
  for (const id of used) entries.delete(id);
  return pairs;
}

export function _reset() {
  entries.clear();
}

export function waitingIds() {
  return [...entries.keys()];
}
