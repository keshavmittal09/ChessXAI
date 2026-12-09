import { io } from 'socket.io-client';
import { API_URL } from './api';

let socket = null;
let currentToken;

/** Single shared socket. Re-created when the auth token changes (login/logout). */
export function getSocket(token) {
  if (socket && currentToken === token) return socket;
  socket?.disconnect();
  currentToken = token;
  socket = io(API_URL, {
    auth: token ? { token } : {},
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionDelay: 500,
    reconnectionDelayMax: 3000,
  });
  // Exposed on purpose for the anti-cheat demo: anyone can open their own socket anyway,
  // so this grants nothing; the server validates every event.
  window.arenaSocket = socket;
  return socket;
}

export const peekSocket = () => socket;
