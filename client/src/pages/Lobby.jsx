import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bot, Copy, Swords, Users, Radio, Zap, Timer, Flame, Hourglass } from 'lucide-react';
import { toast } from 'sonner';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import Segmented from '@/components/ui/Segmented';
import { useAuth } from '@/store/auth';
import { useQueue } from '@/store/queue';
import { useSocket } from '@/hooks/useSocket';
import { get, post } from '@/lib/api';
import { formatClock } from '@/lib/format';

const POOLS = [
  { tc: '1+0', name: 'Bullet', icon: Zap },
  { tc: '3+2', name: 'Blitz', icon: Flame },
  { tc: '5+0', name: 'Blitz', icon: Timer },
  { tc: '10+0', name: 'Rapid', icon: Hourglass },
];

export default function Lobby() {
  const user = useAuth((s) => s.user);
  const setUser = useAuth((s) => s.setUser);
  const { socket } = useSocket();
  const { status: queue, lobby } = useQueue();
  const [rated, setRated] = useState(true);
  const [live, setLive] = useState([]);
  const [challengeOpen, setChallengeOpen] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const load = () => get('/games/live').then((d) => setLive(d.items)).catch(() => {});
    load();
    const id = setInterval(load, 5000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (user) get('/auth/me').then((d) => setUser(d.user)).catch(() => {});
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  function join(tc) {
    if (!user) return navigate('/login', { state: { from: '/' } });
    socket.emit('queue:join', { timeControl: tc, rated });
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
      <div className="space-y-4">
        <Card
          title="Quick pairing"
          action={
            <div className="w-44">
              <Segmented label="Rated or casual" value={rated} onChange={setRated} options={[{ value: true, label: 'Rated' }, { value: false, label: 'Casual' }]} />
            </div>
          }
        >
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {POOLS.map((pool) => {
              const { tc, name, icon: Icon } = pool;
              const searching = queue?.timeControl === tc;
              return (
                <button
                  key={tc}
                  onClick={() => (searching ? socket.emit('queue:leave') : join(tc))}
                  className={`flex flex-col items-center gap-1 rounded-lg border p-5 transition-colors ${
                    searching ? 'border-accent bg-accent/10' : 'border-line bg-surface-2 hover:border-accent/60'
                  }`}
                  aria-pressed={searching}
                >
                  <Icon className="text-accent" size={22} />
                  <span className="text-2xl font-bold tabular">{tc}</span>
                  <span className="text-sm text-muted">{searching ? 'Searching… (cancel)' : name}</span>
                </button>
              );
            })}
          </div>
          {queue && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-md bg-surface-2 p-3 text-sm" aria-live="polite">
              <span className="flex items-center gap-2">
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-line border-t-accent" />
                Looking for a {queue.rated ? 'rated' : 'casual'} {queue.timeControl} opponent · rating band ±{queue.band} · {formatClock(queue.waitedMs)}
              </span>
              {queue.suggestAI && (
                <Button size="sm" onClick={() => { socket.emit('queue:leave'); navigate('/ai'); }}>
                  <Bot size={14} /> Play AI instead
                </Button>
              )}
            </div>
          )}
        </Card>

        <div className="grid gap-4 sm:grid-cols-2">
          <Card title="Play the computer">
            <p className="mb-3 text-sm text-muted">Stockfish in your browser, 8 levels. Unrated.</p>
            <Link to="/ai" className="inline-flex items-center gap-2 rounded-md bg-accent px-4 py-2 font-semibold text-black">
              <Bot size={18} /> Play vs AI
            </Link>
          </Card>
          <Card title="Challenge a friend">
            <p className="mb-3 text-sm text-muted">Create a link with your own time control and colour.</p>
            <Button onClick={() => (user ? setChallengeOpen(true) : navigate('/login'))}>
              <Swords size={18} /> Create challenge
            </Button>
          </Card>
        </div>

        <Card title={<span className="flex items-center gap-2"><Radio size={16} className="text-danger" /> Live games</span>}>
          {live.length === 0 ? (
            <p className="text-sm text-muted">No live games right now. Start one!</p>
          ) : (
            <ul className="divide-y divide-line/60">
              {live.map((gm) => (
                <li key={gm.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                  <span className="truncate">
                    <b>{gm.white?.username}</b> <span className="text-muted">({gm.white?.rating})</span> vs <b>{gm.black?.username}</b>{' '}
                    <span className="text-muted">({gm.black?.rating})</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-3">
                    <span className="text-muted">{gm.timeControl.label} · move {Math.ceil(gm.moveCount / 2)}</span>
                    <Link to={`/watch/${gm.id}`} className="rounded bg-surface-2 px-2 py-1 hover:bg-line">Watch</Link>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="space-y-4">
        <Card title="Arena">
          <dl className="grid grid-cols-3 gap-2 text-center">
            <div><dt className="text-xs text-muted">Online</dt><dd className="text-2xl font-bold tabular"><Users size={14} className="mr-1 inline text-ok" />{lobby.online}</dd></div>
            <div><dt className="text-xs text-muted">Live games</dt><dd className="text-2xl font-bold tabular">{lobby.liveGames}</dd></div>
            <div><dt className="text-xs text-muted">In queue</dt><dd className="text-2xl font-bold tabular">{lobby.inQueue}</dd></div>
          </dl>
        </Card>
        {user ? (
          <Card title="Your ratings" action={<Link to={`/u/${user.username}`} className="text-sm text-accent">Profile →</Link>}>
            <dl className="grid grid-cols-3 gap-2 text-center">
              {['bullet', 'blitz', 'rapid'].map((c) => (
                <div key={c} className="rounded-md bg-surface-2 p-2">
                  <dt className="text-xs capitalize text-muted">{c}</dt>
                  <dd className="text-xl font-bold tabular">{user.ratings?.[c]}</dd>
                </div>
              ))}
            </dl>
          </Card>
        ) : (
          <Card title="Welcome to EndGame">
            <p className="mb-3 text-sm text-muted">Rated games with server-refereed clocks, AI opponents, and an AI coach that explains your mistakes.</p>
            <div className="flex gap-2">
              <Link to="/signup" className="rounded-md bg-accent px-4 py-2 font-semibold text-black">Sign up</Link>
              <Link to="/login" className="rounded-md border border-line px-4 py-2">Log in</Link>
            </div>
          </Card>
        )}
      </div>

      <ChallengeModal open={challengeOpen} onClose={() => setChallengeOpen(false)} />
    </div>
  );
}

function ChallengeModal({ open, onClose }) {
  const [tc, setTc] = useState('5+0');
  const [colour, setColour] = useState('random');
  const [rated, setRated] = useState(false);
  const [to, setTo] = useState('');
  const [link, setLink] = useState(null);
  const [busy, setBusy] = useState(false);

  async function create() {
    setBusy(true);
    try {
      const r = await post('/challenges', { timeControl: tc, colour, rated, ...(to.trim() ? { to: to.trim() } : {}) });
      setLink(`${window.location.origin}/challenge/${r.token}`);
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} onClose={() => { onClose(); setLink(null); }} title="Challenge a friend">
      {link ? (
        <div className="space-y-3">
          <p className="text-sm text-muted">Share this link. The game starts as soon as your friend accepts; keep this tab open.</p>
          <div className="flex gap-2">
            <input readOnly value={link} className="min-w-0 flex-1 rounded-md bg-surface-2 px-2 text-sm" aria-label="Challenge link" onFocus={(e) => e.target.select()} />
            <Button size="sm" onClick={() => navigator.clipboard.writeText(link).then(() => toast.success('Link copied'))}>
              <Copy size={14} /> Copy
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <label className="block text-sm">Time control
            <Segmented label="Time control" value={tc} onChange={setTc} options={['1+0', '3+2', '5+0', '10+0'].map((v) => ({ value: v, label: v }))} />
          </label>
          <label className="block text-sm">Your colour
            <Segmented label="Colour" value={colour} onChange={setColour} options={[{ value: 'white', label: 'White' }, { value: 'random', label: 'Random' }, { value: 'black', label: 'Black' }]} />
          </label>
          <label className="block text-sm">Mode
            <Segmented label="Mode" value={rated} onChange={setRated} options={[{ value: false, label: 'Casual' }, { value: true, label: 'Rated' }]} />
          </label>
          <label className="block text-sm">Send directly to (optional)
            <input value={to} onChange={(e) => setTo(e.target.value)} placeholder="username" className="mt-1 w-full rounded-md bg-surface-2 px-3 py-2" />
          </label>
          <Button onClick={create} disabled={busy} className="w-full">Create link</Button>
        </div>
      )}
    </Modal>
  );
}
