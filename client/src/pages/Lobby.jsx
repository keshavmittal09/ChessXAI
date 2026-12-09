import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bot, Copy, Swords, Users, Radio, Zap, Timer, Flame, Hourglass } from 'lucide-react';
import { toast } from 'sonner';
import SceneHeader from '@/components/realm/SceneHeader';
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
    if (!user) return navigate('/login', { state: { from: '/play' } });
    socket.emit('queue:join', { timeControl: tc, rated });
  }

  return (
    <div className="ml-auto mt-[18vh] max-w-[680px] border-l border-accent/40 p-[clamp(16px,3vw,40px)] sm:mt-0" style={{ background: 'linear-gradient(90deg,#102526e8,#102526b0)', backdropFilter: 'blur(3px)' }}>
      <SceneHeader caption="The Crossing · Gates of rivalry" kicker="Enter / Lobby" title="The Battlefield" className="!mb-3" />
      <p className="mb-4 text-[#d0e1db]">Choose your time control and enter the battlefield.</p>

      <p className="realm-caption mb-2">Mode</p>
      <Segmented label="Rated or casual" value={rated} onChange={setRated} options={[{ value: true, label: 'Rated' }, { value: false, label: 'Casual' }]} />
      <p className="mt-2 text-xs text-muted">{rated ? 'Rated games move your Elo in that time category.' : 'Casual games never change your rating.'}</p>

      <p className="realm-caption mb-2 mt-5">Quick pairing</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {POOLS.map((pool) => {
          const { tc, name, icon: Icon } = pool;
          const searching = queue?.timeControl === tc;
          return (
            <button
              key={tc}
              onClick={() => (searching ? socket.emit('queue:leave') : join(tc))}
              className={`group relative flex cursor-pointer flex-col items-center gap-1.5 border px-3 py-4 transition-[border-color,background,transform] duration-200 ${searching ? 'border-transparent bg-[linear-gradient(110deg,#9ad3b9,#e0f4df)] text-ink shadow-[0_0_28px_#8ef2c344]' : 'border-sage/60 bg-[#0b2226aa] hover:-translate-y-0.5 hover:border-accent hover:bg-[#b9d8ce14]'}`}
              aria-pressed={searching}
              aria-label={searching ? `Cancel ${tc} search` : `Play ${rated ? 'rated' : 'casual'} ${name.toLowerCase()} ${tc}`}
            >
              {searching && <span aria-hidden className="portal-ring" />}
              <Icon className={searching ? 'text-ink' : 'text-glow'} size={18} />
              <span className="font-display text-3xl tabular">{tc}</span>
              <span className={`text-[11px] font-semibold uppercase tracking-[0.2em] ${searching ? 'text-ink' : 'text-accent'}`}>{searching ? 'Searching · cancel' : name}</span>
            </button>
          );
        })}
      </div>
      {queue && (
        <div className="realm-line mt-3 !border !border-glow/30 text-sm" aria-live="polite">
          <span className="flex items-center gap-2">
            <span aria-hidden className="portal-dot" />
            Opening a portal to a {queue.rated ? 'rated' : 'casual'} {queue.timeControl} rival within ±{queue.band} Elo · {formatClock(queue.waitedMs)}
          </span>
          {queue.suggestAI && (
            <Button size="sm" onClick={() => { socket.emit('queue:leave'); navigate('/ai'); }}>
              <Bot size={14} /> Face the Oracle instead
            </Button>
          )}
        </div>
      )}

      <div className="mt-5 space-y-px">
        <div className="realm-line text-sm">
          <span className="flex items-center gap-2"><Users size={14} className="text-ok" /> Online players · <b className="tabular">{lobby.online}</b></span>
          <span className="text-muted">Live games <b className="tabular text-text">{lobby.liveGames}</b> · In queue <b className="tabular text-text">{lobby.inQueue}</b></span>
        </div>
        {user && (
          <div className="realm-line text-sm">
            <Link to={`/u/${user.username}`} className="hover:underline">Your ratings →</Link>
            <span className="flex gap-4">
              {['bullet', 'blitz', 'rapid'].map((c) => (
                <span key={c} className="text-muted capitalize">
                  {c} <b className="font-display text-lg text-text tabular">{user.ratings?.[c]}</b>
                </span>
              ))}
            </span>
          </div>
        )}
        <div className="realm-line text-sm">
          <span>Face the Oracle · Stockfish, 8 levels, unrated</span>
          <Link to="/ai" className="realm-btn !px-3 !py-2 !text-[11px]"><Bot size={14} /> Play vs AI</Link>
        </div>
        <div className="realm-line text-sm">
          <span>Challenge a friend · share a link</span>
          <Button size="sm" variant="ghost" onClick={() => (user ? setChallengeOpen(true) : navigate('/login', { state: { from: '/play' } }))}>
            <Swords size={14} /> Create challenge
          </Button>
        </div>
        {!user && (
          <div className="realm-line text-sm">
            <span>New here? Everyone starts at 1200.</span>
            <span className="flex gap-2">
              <Link to="/signup" className="realm-btn realm-btn-primary !px-3 !py-2 !text-[11px]">Sign up</Link>
              <Link to="/login" className="realm-btn !px-3 !py-2 !text-[11px]">Log in</Link>
            </span>
          </div>
        )}
      </div>

      <h2 className="mb-2 mt-6 flex items-center gap-2 text-xs uppercase tracking-[0.25em] text-accent">
        <Radio size={14} className="text-danger" /> The Observatory · Live games
      </h2>
      {live.length === 0 ? (
        <p className="text-sm text-muted">No live games right now. Start one!</p>
      ) : (
        <ul className="space-y-px">
          {live.map((gm) => (
            <li key={gm.id} className="realm-line text-sm">
              <span className="min-w-0 truncate">
                <b>{gm.white?.username}</b> <span className="text-muted">({gm.white?.rating})</span> vs <b>{gm.black?.username}</b> <span className="text-muted">({gm.black?.rating})</span>
              </span>
              <span className="flex shrink-0 items-center gap-3">
                <span className="text-muted">{gm.timeControl.label} · move {Math.ceil(gm.moveCount / 2)}</span>
                <Link to={`/watch/${gm.id}`} className="realm-btn !px-3 !py-1.5 !text-[11px]">Watch</Link>
              </span>
            </li>
          ))}
        </ul>
      )}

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
            <input readOnly value={link} className="realm-input min-w-0 flex-1 !py-2 text-sm" aria-label="Challenge link" onFocus={(e) => e.target.select()} />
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
            <input value={to} onChange={(e) => setTo(e.target.value)} placeholder="username" className="realm-input mt-1" />
          </label>
          <Button onClick={create} disabled={busy} className="w-full">Create link</Button>
        </div>
      )}
    </Modal>
  );
}
