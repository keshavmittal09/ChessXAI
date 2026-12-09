import { User } from '../models/User.js';
import { Game } from '../models/Game.js';
import * as matchmaking from '../services/matchmaking.service.js';
import * as games from '../services/game.service.js';
import { parseTimeControl } from '../utils/timeControl.js';
import { emitToUser, userRoom } from './emitter.js';
import { allow } from './rateLimiter.js';

export function registerQueueHandlers(io, socket) {
  socket.on('queue:join', async ({ timeControl, rated = true } = {}) => {
    const me = socket.data.user;
    if (!me) return socket.emit('queue:error', { code: 'UNAUTHENTICATED', message: 'Log in to play' });
    if (!allow(socket, 'queue')) return;
    if (!parseTimeControl(timeControl)) return socket.emit('queue:error', { code: 'BAD_REQUEST', message: 'Unknown time control' });
    const user = await User.findById(me.id);
    if (!user || user.isBanned) {
      socket.emit('queue:error', { code: 'BANNED', status: 403, message: 'Your account is banned' });
      return socket.disconnect(true);
    }
    // One live game at a time: a player still in a human game cannot queue for another.
    const busy = await Game.exists({ status: { $in: ['WAITING', 'ACTIVE'] }, mode: { $ne: 'AI' }, $or: [{ white: user._id }, { black: user._id }] });
    if (busy) return socket.emit('queue:error', { code: 'IN_GAME', message: 'Finish your current game first', gameId: String(busy._id) });
    matchmaking.join({ userId: user._id, username: user.username, ratings: user.ratings, timeControl, rated: Boolean(rated) });
    io.to(userRoom(me.id)).emit('queue:joined', matchmaking.status(me.id));
    await runMatching(io);
  });

  socket.on('queue:leave', () => {
    if (!socket.data.user) return;
    matchmaking.leave(socket.data.user.id);
    io.to(userRoom(socket.data.user.id)).emit('queue:left', {});
  });

  socket.on('disconnect', async () => {
    const me = socket.data.user;
    if (!me) return;
    const remaining = await io.in(userRoom(me.id)).fetchSockets();
    if (remaining.length === 0) matchmaking.leave(me.id);
  });
}

let matching = false;
/** Pairs queued players and starts their games. Runs on join and every second. */
export async function runMatching() {
  if (matching) return;
  matching = true;
  try {
    for (const [a, b] of matchmaking.findMatches()) {
      const aWhite = Math.random() < 0.5;
      const [w, bl] = aWhite ? [a, b] : [b, a];
      const game = await games.createGame({
        white: w.userId,
        black: bl.userId,
        timeControl: parseTimeControl(a.timeControl),
        rated: a.rated,
        mode: 'MATCHMAKING',
      });
      const gameId = String(game._id);
      emitToUser(w.userId, 'match:found', { gameId, colour: 'white', opponent: { username: bl.username, rating: bl.rating } });
      emitToUser(bl.userId, 'match:found', { gameId, colour: 'black', opponent: { username: w.username, rating: w.rating } });
    }
  } finally {
    matching = false;
  }
}

/** Pushes band/wait info to everyone still waiting (drives the "Play AI instead" offer). */
export function broadcastQueueStatus(io, ids) {
  for (const id of ids) {
    const s = matchmaking.status(id);
    if (s) io.to(userRoom(id)).emit('queue:status', s);
  }
}
