// Holds the Socket.io server so REST controllers and services can push events
// without importing the socket layer (avoids import cycles).
let io = null;

export const setIo = (server) => {
  io = server;
};
export const getIo = () => io;

export const gameRoom = (gameId) => `game:${gameId}`;
export const playersRoom = (gameId) => `game:${gameId}:players`;
export const userRoom = (userId) => `user:${userId}`;

export function emitToUser(userId, event, payload) {
  io?.to(userRoom(userId)).emit(event, payload);
}

export function emitToGame(gameId, event, payload) {
  io?.to(gameRoom(gameId)).emit(event, payload);
}

export async function disconnectUser(userId, reason = 'BANNED') {
  if (!io) return;
  const sockets = await io.in(userRoom(userId)).fetchSockets();
  for (const s of sockets) {
    s.emit('session:ended', { reason });
    s.disconnect(true);
  }
}

/** Distinct logged-in users with at least one live socket. */
export function onlineUserCount() {
  if (!io) return 0;
  let n = 0;
  for (const room of io.sockets.adapter.rooms.keys()) if (room.startsWith('user:')) n++;
  return n;
}
