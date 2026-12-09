import { Server } from 'socket.io';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { verifyToken } from '../middlewares/auth.middleware.js';
import { setIo, userRoom, onlineUserCount } from './emitter.js';
import { registerGameHandlers } from './game.handlers.js';
import { registerQueueHandlers, runMatching, broadcastQueueStatus } from './queue.handlers.js';
import * as matchmaking from '../services/matchmaking.service.js';
import * as scheduler from '../services/scheduler.service.js';
import { handleDeadline } from '../services/game.service.js';
import { broadcastOver } from './broadcast.js';

export function createRealtime(httpServer) {
  const io = new Server(httpServer, {
    cors: { origin: env.clientUrls, credentials: true },
    // Generous ping so a short Wi-Fi blip is a reconnect, not a lost session.
    pingInterval: 10_000,
    pingTimeout: 8_000,
  });
  setIo(io);

  // Handshake auth with the same JWT as REST. No token = anonymous spectator.
  io.use(async (socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) {
      socket.data.user = null;
      return next();
    }
    try {
      const payload = verifyToken(token);
      const user = await User.findById(payload.sub).select('username role isBanned');
      if (!user) return next(new Error('UNAUTHENTICATED'));
      if (user.isBanned) return next(new Error('BANNED'));
      socket.data.user = { id: String(user._id), username: user.username, role: user.role };
      next();
    } catch {
      next(new Error('UNAUTHENTICATED'));
    }
  });

  io.on('connection', (socket) => {
    if (socket.data.user) socket.join(userRoom(socket.data.user.id));
    registerGameHandlers(io, socket);
    registerQueueHandlers(io, socket);
    socket.emit('lobby:stats', lobbyStats());
  });

  // Matchmaking loop: widen bands over time and pair players.
  const mm = setInterval(async () => {
    await runMatching(io).catch((e) => console.error('[matchmaking]', e));
    broadcastQueueStatus(io, matchmaking.waitingIds());
  }, 1000);
  mm.unref?.();

  const stats = setInterval(() => io.emit('lobby:stats', lobbyStats()), 3000);
  stats.unref?.();

  // Server-side clocks: flag-fall / abort even if nobody sends anything.
  scheduler.startTicker(async (gameId) => {
    const res = await handleDeadline(gameId);
    if (res) broadcastOver(res.over ?? res.aborted);
  });

  return io;
}

function lobbyStats() {
  return { online: onlineUserCount(), liveGames: scheduler.trackedCount(), inQueue: matchmaking.size() };
}
