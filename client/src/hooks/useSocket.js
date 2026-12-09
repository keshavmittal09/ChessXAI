import { useEffect, useState } from 'react';
import { getSocket } from '@/lib/socket';
import { useAuth } from '@/store/auth';

/** Shared socket + live connection status: 'connected' | 'reconnecting' | 'offline'. */
export function useSocket() {
  const token = useAuth((s) => s.token);
  const socket = getSocket(token);
  const [status, setStatus] = useState(socket.connected ? 'connected' : 'reconnecting');

  useEffect(() => {
    const on = () => setStatus('connected');
    const off = () => setStatus('reconnecting');
    const fail = () => setStatus('offline');
    socket.on('connect', on);
    socket.on('disconnect', off);
    socket.io.on('reconnect_failed', fail);
    socket.on('connect_error', fail);
    setStatus(socket.connected ? 'connected' : 'reconnecting');
    return () => {
      socket.off('connect', on);
      socket.off('disconnect', off);
      socket.io.off('reconnect_failed', fail);
      socket.off('connect_error', fail);
    };
  }, [socket]);

  return { socket, status };
}
