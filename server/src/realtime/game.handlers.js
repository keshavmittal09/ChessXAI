import mongoose from 'mongoose';
import { Game, Chat, User } from '../models/index.js';
import * as games from '../services/game.service.js';
import { cleanChatText } from '../utils/profanity.js';
import { gameRoom, playersRoom, emitToGame, emitToUser, getIo } from './emitter.js';
import { broadcastOver } from './broadcast.js';
import * as presence from './presence.js';
import { allow } from './rateLimiter.js';

const isId = (v) => typeof v === 'string' && mongoose.isValidObjectId(v);
const rematchOffers = new Map(); // gameId -> Set<color>

function sendError(socket, code, message, extra = {}) {
  socket.emit('game:error', { code, message, ...extra });
}

function viewers(gameId) {
  const rooms = getIo().sockets.adapter.rooms;
  return Math.max(0, (rooms.get(gameRoom(gameId))?.size ?? 0) - (rooms.get(playersRoom(gameId))?.size ?? 0));
}

const emitViewers = (gameId) => emitToGame(gameId, 'game:viewers', { gameId, count: viewers(gameId) });

/** Wraps a handler: requires login + valid gameId, maps GameErrors to game:error. */
function playerAction(socket, kind, fn) {
  return async (payload = {}) => {
    const gameId = payload?.gameId;
    if (!socket.data.user) return sendError(socket, 'UNAUTHENTICATED', 'Log in to play');
    if (!isId(gameId)) return sendError(socket, 'BAD_REQUEST', 'Invalid gameId');
    if (!allow(socket, kind)) return sendError(socket, 'RATE_LIMITED', 'Slow down', { gameId });
    try {
      await fn(gameId, payload);
    } catch (err) {
      if (err instanceof games.GameError) {
        if (err.over) broadcastOver(err.over);
        const snap = await games.getSnapshot(gameId).catch(() => null);
        return sendError(socket, err.code, err.message, { gameId, fen: snap?.fen, moveNo: snap?.moves.length });
      }
      console.error('[socket]', err);
      sendError(socket, 'SERVER_ERROR', 'Something went wrong', { gameId });
    }
  };
}

export function registerGameHandlers(io, socket) {
  const userId = socket.data.user?.id ?? null;
  socket.data.games ??= new Map(); // gameId -> color | null

  socket.on('game:join', async ({ gameId } = {}) => {
    if (!isId(gameId)) return sendError(socket, 'BAD_REQUEST', 'Invalid gameId');
    const game = await Game.findById(gameId).populate('white black', 'username ratings');
    if (!game) return sendError(socket, 'NOT_FOUND', 'Game not found', { gameId });
    if (game.mode === 'AI' && !games.colorOf(game, userId)) {
      return sendError(socket, 'FORBIDDEN', 'AI games are private', { gameId });
    }
    const color = games.colorOf(game, userId);
    socket.join(gameRoom(gameId));
    socket.data.games.set(gameId, color);

    let chat = [];
    if (color) {
      socket.join(playersRoom(gameId));
      const wasAway = presence.connect(gameId, color, socket.id);
      if (wasAway) emitToGame(gameId, 'opponent:status', { gameId, color, connected: true, since: null });
      const doc = await Chat.findOne({ gameId }).lean();
      chat = (doc?.messages ?? []).slice(-100).map((m) => ({ userId: String(m.userId), username: m.username, text: m.text, at: m.at }));
    }
    socket.emit('game:state', {
      ...games.toSnapshot(game),
      yourColor: color,
      role: color ? 'player' : 'spectator',
      chat,
      presence: presence.status(gameId),
      viewers: viewers(gameId),
    });
    emitViewers(gameId);
  });

  socket.on('game:leave', ({ gameId } = {}) => leaveGame(socket, gameId));

  socket.on(
    'game:move',
    playerAction(socket, 'move', async (gameId, { uci, promotion, moveNo }) => {
      const res = await games.applyMove({ gameId, userId, uci, promotion, moveNo });
      emitToGame(gameId, 'game:moved', res.moved);
      if (res.over) broadcastOver(res.over);
    }),
  );

  socket.on(
    'game:resign',
    playerAction(socket, 'action', async (gameId) => {
      const res = await games.resign(gameId, userId);
      broadcastOver(res.over ?? res.aborted);
    }),
  );

  socket.on(
    'game:abort',
    playerAction(socket, 'action', async (gameId) => broadcastOver(await games.abort(gameId, userId))),
  );

  socket.on(
    'game:draw-offer',
    playerAction(socket, 'action', async (gameId) => {
      const res = await games.offerDraw(gameId, userId);
      if (res.over) broadcastOver(res.over);
      else emitToGame(gameId, 'game:draw-offered', { gameId, by: res.offeredBy });
    }),
  );

  socket.on(
    'game:draw-accept',
    playerAction(socket, 'action', async (gameId) => broadcastOver((await games.acceptDraw(gameId, userId)).over)),
  );

  socket.on(
    'game:draw-decline',
    playerAction(socket, 'action', async (gameId) => {
      const res = await games.declineDraw(gameId, userId);
      if (res.declined) emitToGame(gameId, 'game:draw-declined', { gameId });
    }),
  );

  socket.on(
    'game:claim-win',
    playerAction(socket, 'action', async (gameId) => {
      const color = socket.data.games.get(gameId);
      const opp = color === 'w' ? 'b' : 'w';
      const res = await games.claimWin(gameId, userId, presence.disconnectedSince(gameId, opp));
      broadcastOver(res.over ?? res.aborted);
    }),
  );

  socket.on(
    'game:rematch',
    playerAction(socket, 'action', async (gameId) => {
      const game = await Game.findById(gameId);
      const color = game && games.colorOf(game, userId);
      if (!color || game.mode === 'AI') return sendError(socket, 'NOT_ALLOWED', 'Rematch unavailable', { gameId });
      if (!['FINISHED', 'ABORTED'].includes(game.status)) return sendError(socket, 'NOT_ALLOWED', 'Game still running', { gameId });
      const offers = rematchOffers.get(gameId) ?? new Set();
      offers.add(color);
      rematchOffers.set(gameId, offers);
      if (offers.size < 2) return io.to(playersRoom(gameId)).emit('game:rematch-offered', { gameId, by: color });
      rematchOffers.delete(gameId);
      const next = await games.createGame({
        white: game.black,
        black: game.white,
        timeControl: game.timeControl,
        rated: game.rated,
        mode: game.mode,
      });
      const users = await User.find({ _id: { $in: [game.white, game.black] } }).select('username ratings');
      const name = (id) => users.find((u) => String(u._id) === String(id));
      const cat = game.timeControl.category;
      emitToUser(game.black, 'match:found', { gameId: String(next._id), colour: 'white', opponent: { username: name(game.white)?.username, rating: name(game.white)?.ratings[cat] } });
      emitToUser(game.white, 'match:found', { gameId: String(next._id), colour: 'black', opponent: { username: name(game.black)?.username, rating: name(game.black)?.ratings[cat] } });
    }),
  );

  socket.on(
    'chat:message',
    playerAction(socket, 'chat', async (gameId, { text }) => {
      const color = socket.data.games.get(gameId);
      if (!color) return sendError(socket, 'FORBIDDEN', 'Only players can chat', { gameId });
      const clean = cleanChatText(text);
      if (!clean) return;
      const msg = { userId, username: socket.data.user.username, text: clean, at: new Date() };
      await Chat.updateOne({ gameId }, { $push: { messages: { $each: [msg], $slice: -300 } } }, { upsert: true });
      // Players only: spectators can't read or write player chat.
      io.to(playersRoom(gameId)).emit('chat:message', { gameId, ...msg });
    }),
  );

  socket.on('disconnect', () => {
    for (const gameId of socket.data.games.keys()) leaveGame(socket, gameId, true);
  });
}

function leaveGame(socket, gameId, disconnecting = false) {
  if (!socket.data.games?.has(gameId)) return;
  const color = socket.data.games.get(gameId);
  socket.data.games.delete(gameId);
  if (!disconnecting) {
    socket.leave(gameRoom(gameId));
    socket.leave(playersRoom(gameId));
  }
  if (color) {
    const since = presence.disconnect(gameId, color, socket.id);
    if (since) emitToGame(gameId, 'opponent:status', { gameId, color, connected: false, since });
  }
  // Rooms update after the disconnect handler, so recount on the next tick.
  setImmediate(() => emitViewers(gameId));
}
