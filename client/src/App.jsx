import { lazy, Suspense, useEffect } from 'react';
import { Route, Routes, useNavigate, Link } from 'react-router-dom';
import { Toaster, toast } from 'sonner';
import Layout from '@/components/layout/Layout';
import RequireAuth from '@/components/layout/RequireAuth';
import Lobby from '@/pages/Lobby';
import Auth from '@/pages/Auth';
import Game from '@/pages/Game';
import Challenge from '@/pages/Challenge';
import { useSocket } from '@/hooks/useSocket';
import { useAuth } from '@/store/auth';
import { useQueue } from '@/store/queue';
import { sounds } from '@/lib/sounds';
import Spinner from '@/components/ui/Spinner';

// Heavy pages (charts, engine) load on demand so the lobby is fast.
const PlayAI = lazy(() => import('@/pages/PlayAI'));
const Review = lazy(() => import('@/pages/Review'));
const Profile = lazy(() => import('@/pages/Profile'));
const Leaderboard = lazy(() => import('@/pages/Leaderboard'));
const Admin = lazy(() => import('@/pages/Admin'));
const Puzzles = lazy(() => import('@/pages/Puzzles'));

/** App-wide socket events: matchmaking, incoming challenges, bans. */
function GlobalSocketEvents() {
  const { socket } = useSocket();
  const navigate = useNavigate();
  const logout = useAuth((s) => s.logout);
  const { setStatus, setLobby } = useQueue();

  useEffect(() => {
    const onMatch = (m) => {
      setStatus(null);
      sounds.notify();
      toast.success(`Matched with ${m.opponent?.username ?? 'opponent'}${m.opponent?.rating ? ` (${m.opponent.rating})` : ''}. You play ${m.colour}.`);
      navigate(`/game/${m.gameId}`);
    };
    const onQueue = (s) => setStatus(s);
    const onLeft = () => setStatus(null);
    const onQueueError = (e) => {
      setStatus(null);
      toast.error(e.message);
      if (e.code === 'BANNED') logout();
    };
    const onChallenge = (c) => {
      sounds.notify();
      toast(`${c.from} challenges you (${c.timeControl}${c.rated ? ', rated' : ''})`, { action: { label: 'View', onClick: () => navigate(`/challenge/${c.token}`) }, duration: 15000 });
    };
    const onEnded = (e) => {
      if (e.reason === 'BANNED') {
        toast.error('Your account has been banned.');
        logout();
      }
    };
    const onConnectError = (err) => {
      if (err.message === 'BANNED') {
        toast.error('Your account has been banned.');
        logout();
      }
    };
    socket.on('match:found', onMatch);
    socket.on('queue:joined', onQueue);
    socket.on('queue:status', onQueue);
    socket.on('queue:left', onLeft);
    socket.on('queue:error', onQueueError);
    socket.on('challenge:received', onChallenge);
    socket.on('session:ended', onEnded);
    socket.on('connect_error', onConnectError);
    socket.on('lobby:stats', setLobby);
    return () => {
      socket.off('match:found', onMatch);
      socket.off('queue:joined', onQueue);
      socket.off('queue:status', onQueue);
      socket.off('queue:left', onLeft);
      socket.off('queue:error', onQueueError);
      socket.off('challenge:received', onChallenge);
      socket.off('session:ended', onEnded);
      socket.off('connect_error', onConnectError);
      socket.off('lobby:stats', setLobby);
    };
  }, [socket, navigate, logout, setStatus, setLobby]);
  return null;
}

export default function App() {
  return (
    <>
      <GlobalSocketEvents />
      <Toaster theme="dark" position="top-center" richColors />
      <Suspense fallback={<Spinner />}>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Lobby />} />
          <Route path="/login" element={<Auth mode="login" />} />
          <Route path="/signup" element={<Auth mode="signup" />} />
          <Route path="/game/:id" element={<Game />} />
          <Route path="/watch/:id" element={<Game spectate />} />
          <Route path="/ai" element={<RequireAuth><PlayAI /></RequireAuth>} />
          <Route path="/review/:gameId" element={<RequireAuth><Review /></RequireAuth>} />
          <Route path="/u/:username" element={<Profile />} />
          <Route path="/leaderboard" element={<Leaderboard />} />
          <Route path="/puzzles" element={<RequireAuth><Puzzles /></RequireAuth>} />
          <Route path="/challenge/:token" element={<Challenge />} />
          <Route path="/admin" element={<RequireAuth role="ADMIN"><Admin /></RequireAuth>} />
          <Route path="*" element={<p className="p-10 text-center text-muted">Page not found. <Link to="/" className="text-accent">Go to the lobby</Link></p>} />
        </Route>
      </Routes>
      </Suspense>
    </>
  );
}
