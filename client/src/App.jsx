import { lazy, Suspense, useEffect, useRef } from 'react';
import { Route, Routes, useNavigate, useLocation, Link } from 'react-router-dom';
import { Toaster, toast } from 'sonner';
import Layout from '@/components/layout/Layout';
import RequireAuth from '@/components/layout/RequireAuth';
import Landing from '@/pages/Landing';
import { useSocket } from '@/hooks/useSocket';
import { useAuth } from '@/store/auth';
import { useQueue } from '@/store/queue';
import { sounds, unlockAudio } from '@/lib/sounds';
import Spinner from '@/components/ui/Spinner';
import { API_URL } from '@/lib/api';

// Only the landing ships in the first bundle; every other scene (board, charts, engine) loads on demand.
const Lobby = lazy(() => import('@/pages/Lobby'));
const Auth = lazy(() => import('@/pages/Auth'));
const Game = lazy(() => import('@/pages/Game'));
const Challenge = lazy(() => import('@/pages/Challenge'));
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
      if (e.code === 'IN_GAME' && e.gameId) {
        toast(e.message, { action: { label: 'Return to game', onClick: () => navigate(`/game/${e.gameId}`) } });
        return;
      }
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

/** Free hosting sleeps when idle: tell the user while the API wakes up instead of looking broken. */
function ServerWakeNotice() {
  useEffect(() => {
    let id = null;
    const timer = setTimeout(() => {
      id = toast.loading('Bringing the game server back from the Quantum Realm… (free hosting sleeps when idle, this takes up to a minute)');
    }, 2500);
    const ping = async (tries = 0) => {
      try {
        const r = await fetch(`${API_URL}/api/v1/health`, { cache: 'no-store' });
        if (!r.ok) throw new Error();
        clearTimeout(timer);
        if (id !== null) toast.success('Server is awake', { id, duration: 2000 });
      } catch {
        if (tries < 30) setTimeout(() => ping(tries + 1), 3000);
        else if (id !== null) toast.error('Cannot reach the game server. Please try again later.', { id });
      }
    };
    ping();
    return () => clearTimeout(timer);
  }, []);
  return null;
}

/** Realm sound layer: unlocks audio on the first gesture, ticks on buttons, whooshes between pages. */
function RealmAudio() {
  const { pathname } = useLocation();
  useEffect(() => {
    const unlock = () => unlockAudio();
    const tap = (e) => {
      if (e.target.closest?.('.realm-btn, .realm-chip, nav a')) sounds.tap();
    };
    addEventListener('pointerdown', unlock, { capture: true });
    addEventListener('keydown', unlock, { capture: true });
    addEventListener('click', tap, { capture: true });
    return () => {
      removeEventListener('pointerdown', unlock, { capture: true });
      removeEventListener('keydown', unlock, { capture: true });
      removeEventListener('click', tap, { capture: true });
    };
  }, []);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    sounds.page();
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <>
      <GlobalSocketEvents />
      <RealmAudio />
      <ServerWakeNotice />
      <Toaster
        theme="dark"
        position="top-center"
        richColors
        toastOptions={{ style: { background: '#0d2427f2', border: '1px solid #2c4d48', color: '#f2efe4', borderRadius: 0, letterSpacing: '0.02em' } }}
      />
      <Suspense fallback={<Spinner />}>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Auth key="login" mode="login" />} />
        <Route path="/signup" element={<Auth key="signup" mode="signup" />} />
        <Route element={<Layout />}>
          <Route path="/play" element={<Lobby />} />
          <Route path="/game/:id" element={<Game />} />
          <Route path="/watch/:id" element={<Game spectate />} />
          <Route path="/ai" element={<RequireAuth><PlayAI /></RequireAuth>} />
          <Route path="/review/:gameId" element={<RequireAuth><Review /></RequireAuth>} />
          <Route path="/u/:username" element={<Profile />} />
          <Route path="/leaderboard" element={<Leaderboard />} />
          <Route path="/puzzles" element={<RequireAuth><Puzzles /></RequireAuth>} />
          <Route path="/challenge/:token" element={<Challenge />} />
          <Route path="/admin" element={<RequireAuth role="ADMIN"><Admin /></RequireAuth>} />
          <Route path="*" element={<p className="p-10 text-center text-muted"><i className="mb-2 block font-display text-xl text-glow/90">“Reality is often disappointing.”</i>This path leads nowhere. <Link to="/play" className="text-glow underline">Return to the Battlefield</Link></p>} />
        </Route>
      </Routes>
      </Suspense>
    </>
  );
}
