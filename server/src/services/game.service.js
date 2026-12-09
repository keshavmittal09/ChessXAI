// The single owner of game state (PS02 hint 1). Socket handlers, AI-game routes, the
// clock ticker and tests all go through these functions; nothing else writes a game.
import { Chess } from 'chess.js';
import { Game, User, RatingHistory } from '../models/index.js';
import { withTransaction } from '../config/db.js';
import { env } from '../config/env.js';
import { withGameLock } from './lock.service.js';
import { clockAfterMove, clocksAt, isClockRunning } from './clock.service.js';
import { detectEnd, replay, timeoutResult, UCI_RE } from './rules.service.js';
import { computeElo, scoreFromResult } from './rating.service.js';
import * as scheduler from './scheduler.service.js';

export class GameError extends Error {
  constructor(code, message, over = null) {
    super(message ?? code);
    this.code = code;
    // Set when the failed action itself ended the game (e.g. a move sent after flag-fall).
    this.over = over;
  }
}

const LIVE = ['WAITING', 'ACTIVE'];
const START_FEN = new Chess().fen();

// gameId -> { ply, chess } so we don't replay the whole game for every move.
const chessCache = new Map();

function getChess(game) {
  const id = String(game._id);
  const hit = chessCache.get(id);
  if (hit && hit.ply === game.moves.length) return hit.chess;
  const chess = replay(game.initialFen ?? START_FEN, game.moves);
  chessCache.set(id, { ply: game.moves.length, chess });
  return chess;
}

const idOf = (v) => (v && v._id ? String(v._id) : v ? String(v) : null);

/** 'w' | 'b' | null — which side this user plays in this game. */
export function colorOf(game, userId) {
  if (!userId) return null;
  if (idOf(game.white) === String(userId)) return 'w';
  if (idOf(game.black) === String(userId)) return 'b';
  return null;
}

export async function createGame({ white, black, timeControl, rated, mode, aiLevel = null, aiColor = null }) {
  const now = new Date();
  const game = await Game.create({
    white,
    black,
    timeControl,
    rated: mode === 'AI' ? false : Boolean(rated),
    mode,
    aiLevel,
    aiColor,
    status: 'WAITING',
    clocks: { wMs: timeControl.baseMs, bMs: timeControl.baseMs, lastMoveAt: now },
    startedAt: now,
  });
  scheduler.track(game);
  return game;
}

// ---------------------------------------------------------------------------
// Moves
// ---------------------------------------------------------------------------

/**
 * Validates and applies one move. Returns { game, moved, over }.
 * moved = payload for `game:moved`; over = finished game doc if this move ended it.
 */
export function applyMove({ gameId, userId, uci, promotion, moveNo }) {
  return withGameLock(gameId, () => applyMoveUnlocked({ gameId, userId, uci, promotion, moveNo }));
}

async function applyMoveUnlocked({ gameId, userId, uci, promotion, moveNo }) {
  const now = Date.now();
  const game = await Game.findById(gameId);
  if (!game) throw new GameError('NOT_FOUND', 'Game not found');
  if (!LIVE.includes(game.status)) throw new GameError('GAME_OVER', 'This game has ended');

  const color = colorOf(game, userId);
  if (game.mode === 'AI') {
    // The human submits both their own moves and the engine's replies (computed in their
    // browser). The server still validates every one; AI games are unrated by design.
    if (!color) throw new GameError('NOT_A_PLAYER', 'You are not a player in this game');
  } else {
    if (!color) throw new GameError('NOT_A_PLAYER', 'You are not a player in this game');
    if (color !== game.turn) throw new GameError('NOT_YOUR_TURN', 'It is not your turn');
  }
  if (!Number.isInteger(moveNo) || moveNo !== game.moves.length) {
    throw new GameError('STALE_MOVE', `Expected move number ${game.moves.length}`);
  }

  let move = String(uci ?? '').toLowerCase();
  if (promotion && move.length === 4) move += String(promotion).toLowerCase();
  if (!UCI_RE.test(move)) throw new GameError('ILLEGAL_MOVE', 'Malformed move');

  const mover = game.turn;
  let clocks = { wMs: game.clocks.wMs, bMs: game.clocks.bMs, lastMoveAt: new Date(now) };
  if (game.mode !== 'AI') {
    const res = clockAfterMove(game, mover, now);
    if (res.flagged) {
      const over = await finishGame(game._id, timeoutResult(game.fen, mover));
      throw new GameError('TIMEOUT', 'Your time ran out', over);
    }
    clocks = res.clocks;
  }

  const chess = getChess(game);
  const from = move.slice(0, 2);
  const to = move.slice(2, 4);
  const candidates = chess.moves({ square: from, verbose: true }).filter((m) => m.to === to);
  if (candidates.length === 0) throw new GameError('ILLEGAL_MOVE', 'Illegal move');
  if (candidates.some((m) => m.promotion) && move.length === 4) {
    throw new GameError('PROMOTION_REQUIRED', 'Choose a promotion piece');
  }

  const played = chess.move({ from, to, promotion: move[4] });
  const entry = {
    san: played.san,
    uci: played.from + played.to + (played.promotion ?? ''),
    fen: chess.fen(),
    by: mover,
    timeLeftMs: mover === 'w' ? clocks.wMs : clocks.bMs,
    at: new Date(now),
  };

  // Atomic update conditioned on the previous ply count: protects against double-sends
  // and against a second process racing us.
  const updated = await Game.findOneAndUpdate(
    { _id: game._id, status: { $in: LIVE }, moves: { $size: game.moves.length } },
    {
      $push: { moves: entry },
      $set: { fen: entry.fen, turn: chess.turn(), clocks, status: 'ACTIVE', drawOffer: null },
    },
    { new: true },
  );
  if (!updated) {
    chessCache.delete(String(game._id));
    throw new GameError('STALE_MOVE', 'Game changed, please resync');
  }
  chessCache.set(String(game._id), { ply: updated.moves.length, chess });

  const moved = movedPayload(updated, entry, now);
  const end = detectEnd(chess);
  if (end) {
    const over = await finishGame(updated._id, end);
    return { game: over ?? updated, moved, over };
  }
  scheduler.track(updated);
  return { game: updated, moved, over: null };
}

export function movedPayload(game, entry, now = Date.now()) {
  const c = clocksAt(game, now);
  return {
    gameId: String(game._id),
    san: entry.san,
    uci: entry.uci,
    fen: entry.fen,
    by: entry.by,
    clocks: { w: c.w, b: c.b },
    clockRunning: isClockRunning(game),
    turn: game.turn,
    moveNo: game.moves.length,
    serverTs: now,
  };
}

// ---------------------------------------------------------------------------
// Ending a game
// ---------------------------------------------------------------------------

const statKey = (result, color) => {
  if (result === '1/2-1/2') return 'draws';
  const won = (result === '1-0' && color === 'w') || (result === '0-1' && color === 'b');
  return won ? 'wins' : 'losses';
};

/**
 * Ends a live game. Ratings for both players + the game's FINISHED status are written in
 * ONE transaction. Idempotent: a resign racing a flag-fall only ends (and rates) once.
 * Caller must hold the game lock.
 */
export async function finishGame(gameId, { result, reason }) {
  const finished = await withTransaction(async (session) => {
    const game = await Game.findOne({ _id: gameId, status: { $in: LIVE } })
      .populate('white black', 'username ratings gamesPlayed')
      .session(session);
    if (!game) return null;

    const set = { status: 'FINISHED', result, endReason: reason, endedAt: new Date(), drawOffer: null };
    const cat = game.timeControl.category;

    if (game.mode === 'AI') {
      const humanColor = game.aiColor === 'w' ? 'b' : 'w';
      const human = humanColor === 'w' ? game.white : game.black;
      await User.updateOne(
        { _id: human._id },
        { $inc: { [`stats.vsAI.${statKey(result, humanColor)}`]: 1 } },
        { session },
      );
    } else if (game.rated && game.white && game.black) {
      const elo = computeElo(game.white.ratings[cat], game.black.ratings[cat], scoreFromResult(result), env.eloK);
      for (const [color, user] of [
        ['w', game.white],
        ['b', game.black],
      ]) {
        await User.updateOne(
          { _id: user._id },
          {
            $set: { [`ratings.${cat}`]: elo[color].after },
            $inc: { [`gamesPlayed.${cat}`]: 1, [`stats.${cat}.${statKey(result, color)}`]: 1 },
          },
          { session },
        );
      }
      await RatingHistory.create(
        [
          { userId: game.white._id, category: cat, rating: elo.w.after, gameId: game._id },
          { userId: game.black._id, category: cat, rating: elo.b.after, gameId: game._id },
        ],
        { session, ordered: true },
      );
      set.ratingBefore = { w: elo.w.before, b: elo.b.before };
      set.ratingDelta = { w: elo.w.delta, b: elo.b.delta };
      set.ratingDeltaExact = { w: elo.w.exact, b: elo.b.exact };
    }

    set.pgn = buildPgn(game, result, reason);
    return Game.findOneAndUpdate({ _id: gameId, status: { $in: LIVE } }, { $set: set }, { new: true, session });
  });

  scheduler.untrack(gameId);
  chessCache.delete(String(gameId));
  return finished;
}

export async function abortGame(gameId) {
  const game = await Game.findOneAndUpdate(
    { _id: gameId, status: { $in: LIVE } },
    { $set: { status: 'ABORTED', endReason: 'ABORTED', endedAt: new Date(), drawOffer: null } },
    { new: true },
  );
  scheduler.untrack(gameId);
  chessCache.delete(String(gameId));
  return game;
}

function playerName(p, game, color) {
  if (p?.username) return p.username;
  return game.aiColor === color ? `Stockfish Level ${game.aiLevel}` : '?';
}

export function buildPgn(game, result = game.result, reason = game.endReason) {
  const chess = replay(game.initialFen ?? START_FEN, game.moves);
  const d = new Date(game.startedAt ?? game.createdAt ?? Date.now());
  chess.setHeader('Event', game.mode === 'AI' ? 'Casual game vs AI' : `${game.rated ? 'Rated' : 'Casual'} ${game.timeControl.category} game`);
  chess.setHeader('Site', 'Chess Arena');
  chess.setHeader('Date', `${d.getUTCFullYear()}.${String(d.getUTCMonth() + 1).padStart(2, '0')}.${String(d.getUTCDate()).padStart(2, '0')}`);
  chess.setHeader('White', playerName(game.white, game, 'w'));
  chess.setHeader('Black', playerName(game.black, game, 'b'));
  chess.setHeader('Result', result === '1/2-1/2' ? '1/2-1/2' : result ?? '*');
  chess.setHeader('TimeControl', `${game.timeControl.baseMs / 1000}+${game.timeControl.incMs / 1000}`);
  if (game.white?.ratings) chess.setHeader('WhiteElo', String(game.ratingBefore?.w ?? game.white.ratings[game.timeControl.category]));
  if (game.black?.ratings) chess.setHeader('BlackElo', String(game.ratingBefore?.b ?? game.black.ratings[game.timeControl.category]));
  if (reason) chess.setHeader('Termination', reason);
  return chess.pgn();
}

// ---------------------------------------------------------------------------
// Player actions (each takes the per-game lock)
// ---------------------------------------------------------------------------

async function loadLiveAsPlayer(gameId, userId) {
  const game = await Game.findById(gameId);
  if (!game) throw new GameError('NOT_FOUND', 'Game not found');
  const color = colorOf(game, userId);
  if (!color) throw new GameError('NOT_A_PLAYER', 'You are not a player in this game');
  if (!LIVE.includes(game.status)) throw new GameError('GAME_OVER', 'This game has ended');
  return { game, color };
}

export const resign = (gameId, userId) =>
  withGameLock(gameId, async () => {
    const { game, color } = await loadLiveAsPlayer(gameId, userId);
    if (game.moves.length < 2 && game.mode !== 'AI') return { aborted: await abortGame(gameId) };
    return { over: await finishGame(game._id, { result: color === 'w' ? '0-1' : '1-0', reason: 'RESIGN' }) };
  });

export const abort = (gameId, userId) =>
  withGameLock(gameId, async () => {
    const { game } = await loadLiveAsPlayer(gameId, userId);
    if (game.moves.length >= 2) throw new GameError('CANNOT_ABORT', 'Too late to abort; resign instead');
    return abortGame(game._id);
  });

export const offerDraw = (gameId, userId) =>
  withGameLock(gameId, async () => {
    const { game, color } = await loadLiveAsPlayer(gameId, userId);
    if (game.mode === 'AI') throw new GameError('NOT_ALLOWED', 'The AI does not accept draws');
    if (game.drawOffer && game.drawOffer !== color) {
      // Both sides offered: that's an agreement.
      return { over: await finishGame(game._id, { result: '1/2-1/2', reason: 'AGREEMENT' }) };
    }
    await Game.updateOne({ _id: game._id }, { $set: { drawOffer: color } });
    return { offeredBy: color };
  });

export const acceptDraw = (gameId, userId) =>
  withGameLock(gameId, async () => {
    const { game, color } = await loadLiveAsPlayer(gameId, userId);
    if (!game.drawOffer || game.drawOffer === color) throw new GameError('NO_DRAW_OFFER', 'No draw offer to accept');
    return { over: await finishGame(game._id, { result: '1/2-1/2', reason: 'AGREEMENT' }) };
  });

export const declineDraw = (gameId, userId) =>
  withGameLock(gameId, async () => {
    const { game, color } = await loadLiveAsPlayer(gameId, userId);
    if (!game.drawOffer || game.drawOffer === color) return { declined: false };
    await Game.updateOne({ _id: game._id }, { $set: { drawOffer: null } });
    return { declined: true };
  });

/** Opponent disconnected long enough: the connected player takes the win. */
export const claimWin = (gameId, userId, opponentDisconnectedSince) =>
  withGameLock(gameId, async () => {
    const { game, color } = await loadLiveAsPlayer(gameId, userId);
    if (!opponentDisconnectedSince || Date.now() - opponentDisconnectedSince < env.disconnectClaimMs) {
      throw new GameError('CANNOT_CLAIM', 'Opponent has not been gone long enough');
    }
    if (game.moves.length < 2) return { aborted: await abortGame(game._id) };
    return { over: await finishGame(game._id, { result: color === 'w' ? '1-0' : '0-1', reason: 'ABANDON' }) };
  });

/** AI games: the client reports a flag-fall or resignation (unrated, so trust is cheap). */
export const endAiGame = (gameId, userId, reason) =>
  withGameLock(gameId, async () => {
    const { game, color } = await loadLiveAsPlayer(gameId, userId);
    if (game.mode !== 'AI') throw new GameError('NOT_ALLOWED', 'Not an AI game');
    if (reason === 'ABORT' && game.moves.length < 2) return { aborted: await abortGame(game._id) };
    const loserColor = reason === 'AI_TIMEOUT' ? game.aiColor : color;
    const end =
      reason === 'TIMEOUT' || reason === 'AI_TIMEOUT'
        ? timeoutResult(game.fen, loserColor)
        : { result: loserColor === 'w' ? '0-1' : '1-0', reason: 'RESIGN' };
    return { over: await finishGame(game._id, end) };
  });

/** Called by the ticker when a game's abort window or a player's clock has run out. */
export const handleDeadline = (gameId) =>
  withGameLock(gameId, async () => {
    const game = await Game.findById(gameId);
    if (!game || !LIVE.includes(game.status) || game.mode === 'AI') return null;
    const now = Date.now();
    if (game.moves.length < 2) {
      if (now - new Date(game.clocks.lastMoveAt).getTime() >= env.abortWindowMs) {
        return { aborted: await abortGame(game._id) };
      }
    } else {
      const c = clocksAt(game, now);
      const flagged = c.w <= 0 ? 'w' : c.b <= 0 ? 'b' : null;
      if (flagged) return { over: await finishGame(game._id, timeoutResult(game.fen, flagged)) };
    }
    scheduler.track(game);
    return null;
  });

// ---------------------------------------------------------------------------
// Admin
// ---------------------------------------------------------------------------

/** Voids a finished game and reverts exactly the stored rating deltas. */
export async function voidGame(gameId, adminId) {
  return withTransaction(async (session) => {
    const game = await Game.findById(gameId).session(session);
    if (!game) throw new GameError('NOT_FOUND', 'Game not found');
    if (game.status !== 'FINISHED') throw new GameError('NOT_ALLOWED', 'Only finished games can be voided');
    const cat = game.timeControl.category;
    if (game.rated && game.ratingDelta?.w !== undefined) {
      for (const color of ['w', 'b']) {
        const uid = color === 'w' ? game.white : game.black;
        await User.updateOne(
          { _id: uid },
          {
            $inc: {
              [`ratings.${cat}`]: -game.ratingDelta[color],
              [`gamesPlayed.${cat}`]: -1,
              [`stats.${cat}.${statKey(game.result, color)}`]: -1,
            },
          },
          { session },
        );
      }
      await RatingHistory.deleteMany({ gameId: game._id }, { session });
    }
    game.status = 'VOIDED';
    game.voidedBy = adminId;
    await game.save({ session });
    return game;
  });
}

// ---------------------------------------------------------------------------
// Read models
// ---------------------------------------------------------------------------

const publicPlayer = (p, game, color) =>
  p && p.username
    ? { id: String(p._id), username: p.username, rating: p.ratings?.[game.timeControl.category] }
    : game.aiColor === color
      ? { id: null, username: `Stockfish L${game.aiLevel}`, rating: null, isAI: true }
      : null;

/** Full snapshot for game:state / GET /games/:id. Never includes internal flags. */
export function toSnapshot(game, now = Date.now()) {
  const c = clocksAt(game, now);
  return {
    id: String(game._id),
    white: publicPlayer(game.white, game, 'w'),
    black: publicPlayer(game.black, game, 'b'),
    mode: game.mode,
    rated: game.rated,
    aiLevel: game.aiLevel ?? null,
    aiColor: game.aiColor ?? null,
    timeControl: game.timeControl,
    status: game.status,
    fen: game.fen,
    turn: game.turn,
    moves: game.moves.map((m) => ({ san: m.san, uci: m.uci, fen: m.fen, by: m.by, timeLeftMs: m.timeLeftMs })),
    clocks: { w: Math.max(0, c.w), b: Math.max(0, c.b) },
    clockRunning: isClockRunning(game),
    abortDeadline:
      LIVE.includes(game.status) && game.moves.length < 2 && game.mode !== 'AI'
        ? new Date(game.clocks.lastMoveAt).getTime() + env.abortWindowMs
        : null,
    drawOffer: game.drawOffer,
    result: game.result,
    endReason: game.endReason,
    ratingBefore: game.ratingBefore?.w !== undefined ? game.ratingBefore : null,
    ratingDelta: game.ratingDelta?.w !== undefined ? game.ratingDelta : null,
    ratingDeltaExact: game.ratingDeltaExact?.w !== undefined ? game.ratingDeltaExact : null,
    initialFen: game.initialFen,
    createdAt: game.createdAt,
    endedAt: game.endedAt,
    serverTs: now,
  };
}

export async function getSnapshot(gameId) {
  const game = await Game.findById(gameId).populate('white black', 'username ratings');
  return game ? toSnapshot(game) : null;
}
