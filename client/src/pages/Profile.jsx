import { useEffect, useState } from 'react';
import PieceIcon from '@/components/board/PieceIcon';
import { Link, useParams } from 'react-router-dom';
import { CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Download } from 'lucide-react';
import Card from '@/components/ui/Card';
import SixStones from '@/components/realm/SixStones';
import SceneHeader from '@/components/realm/SceneHeader';
import { useAuth } from '@/store/auth';
import Segmented from '@/components/ui/Segmented';
import Spinner from '@/components/ui/Spinner';
import Button from '@/components/ui/Button';
import { API_URL, get } from '@/lib/api';
import { REASON_TEXT, signed, timeAgo } from '@/lib/format';

const CATS = ['bullet', 'blitz', 'rapid'];
const OUTCOME_COLOR = { win: '#7fd6a4', loss: '#ff8f7a', draw: '#9fbdb3' };

export default function Profile() {
  const { username } = useParams();
  const me = useAuth((s) => s.user);
  const [data, setData] = useState(null);
  const [games, setGames] = useState(null);
  const [page, setPage] = useState(1);
  const [cat, setCat] = useState('blitz');
  const [mode, setMode] = useState('ALL');
  const [error, setError] = useState('');

  useEffect(() => {
    get(`/users/${username}`)
      .then((d) => {
        setData(d);
        const best = CATS.reduce((a, c) => (d.ratingHistory[c].length > d.ratingHistory[a].length ? c : a), 'blitz');
        setCat(best);
      })
      .catch((e) => setError(e.message));
  }, [username]);

  useEffect(() => {
    const q = new URLSearchParams({ page, limit: 10, ...(mode !== 'ALL' ? { mode } : {}) });
    get(`/users/${username}/games?${q}`).then(setGames).catch(() => {});
  }, [username, page, mode]);

  if (error) return <p className="p-8 text-center text-danger">{error}</p>;
  if (!data) return <Spinner label="Loading profile" />;
  const u = data.user;
  const mine = me?.username === u.username;
  const hist = data.ratingHistory[cat].map((h, i) => ({ i: i + 1, rating: h.rating, at: new Date(h.at).toLocaleDateString() }));
  const total = CATS.reduce((s, c) => ({ wins: s.wins + u.stats[c].wins, losses: s.losses + u.stats[c].losses, draws: s.draws + u.stats[c].draws }), { wins: 0, losses: 0, draws: 0 });
  const donut = [
    { name: 'Wins', value: total.wins, color: OUTCOME_COLOR.win },
    { name: 'Losses', value: total.losses, color: OUTCOME_COLOR.loss },
    { name: 'Draws', value: total.draws, color: OUTCOME_COLOR.draw },
  ];

  return (
    <div className="space-y-4">
      <SceneHeader caption="The Legacy · Your own sanctum" kicker={mine ? 'Your Legacy' : 'A legend of the realm'} title={u.username} className="!mb-0">
        <p className="mt-2 text-sm text-muted">Member since {new Date(u.createdAt).toLocaleDateString()}{u.isBanned && <b className="ml-2 text-danger">Banned</b>}</p>
      </SceneHeader>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {CATS.map((c) => (
          <Card key={c}>
            <p className="text-[10px] uppercase tracking-[0.25em] text-muted">{c}</p>
            <p className="font-display text-4xl text-accent tabular">{u.ratings[c]}</p>
            <p className="text-xs text-muted">{u.gamesPlayed[c]} games · {u.stats[c].wins}W {u.stats[c].losses}L {u.stats[c].draws}D</p>
          </Card>
        ))}
        <Card>
          <p className="text-[10px] uppercase tracking-[0.25em] text-muted">vs the Oracle (unrated)</p>
          <p className="font-display text-4xl text-accent tabular">{u.stats.vsAI.wins}<span className="text-lg text-muted">/{u.stats.vsAI.wins + u.stats.vsAI.losses + u.stats.vsAI.draws}</span></p>
          <p className="text-xs text-muted">{u.stats.vsAI.wins}W {u.stats.vsAI.losses}L {u.stats.vsAI.draws}D</p>
        </Card>
      </div>

      <SixStones stones={data.stones} mine={mine} />

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <Card title="Rating history" action={<div className="w-64"><Segmented label="Category" value={cat} onChange={setCat} options={CATS.map((c) => ({ value: c, label: c[0].toUpperCase() + c.slice(1) }))} /></div>}>
          {hist.length < 2 ? (
            <p className="py-10 text-center text-sm text-muted">Not enough {cat} games yet.</p>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={hist} margin={{ left: -10, right: 10 }}>
                  <CartesianGrid stroke="#2c4d48" strokeDasharray="3 3" />
                  <XAxis dataKey="at" tick={{ fill: '#9fbdb3', fontSize: 11 }} />
                  <YAxis domain={['dataMin - 30', 'dataMax + 30']} tick={{ fill: '#9fbdb3', fontSize: 11 }} />
                  <Tooltip contentStyle={{ background: '#0d2427', border: '1px solid #2c4d48' }} />
                  <Line type="monotone" dataKey="rating" stroke="#b9ffdc" strokeWidth={2} dot={{ r: 2 }} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
        <Card title="Results (rated)">
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={donut} dataKey="value" nameKey="name" innerRadius={50} outerRadius={75} paddingAngle={2} isAnimationActive={false}>
                  {donut.map((d) => <Cell key={d.name} fill={d.color} />)}
                </Pie>
                <Tooltip contentStyle={{ background: '#0d2427', border: '1px solid #2c4d48' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <ul className="flex justify-around text-sm">
            {donut.map((d) => <li key={d.name}><span className="mr-1 inline-block h-2 w-2 rounded-full" style={{ background: d.color }} />{d.name} {d.value}</li>)}
          </ul>
        </Card>
      </div>

      <Card title="Recent games" action={<div className="w-56"><Segmented label="Game type" value={mode} onChange={(m) => { setMode(m); setPage(1); }} options={[{ value: 'ALL', label: 'All' }, { value: 'HUMAN', label: 'Human' }, { value: 'AI', label: 'AI' }]} /></div>}>
        {!games ? <Spinner /> : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-muted">
                  <tr><th className="py-2 font-normal">Opponent</th><th className="font-normal">Result</th><th className="font-normal">Rating</th><th className="font-normal">Type</th><th className="font-normal">Moves</th><th className="font-normal">When</th><th /></tr>
                </thead>
                <tbody className="divide-y divide-line/50">
                  {games.items.map((g) => (
                    <tr key={g.id}>
                      <td className="py-2">
                        <PieceIcon code={g.color === 'w' ? 'wK' : 'bK'} label={g.color === 'w' ? 'Played white' : 'Played black'} className="mr-2 h-5 w-5 align-[-4px]" />
                        {g.opponent.isAI ? g.opponent.username : <Link to={`/u/${g.opponent.username}`} className="hover:underline">{g.opponent.username}</Link>}
                      </td>
                      <td><span style={{ color: OUTCOME_COLOR[g.outcome] }} className="font-semibold capitalize">{g.outcome}</span> <span className="text-xs text-muted">{REASON_TEXT[g.endReason]}</span></td>
                      <td className={`tabular ${g.ratingDelta > 0 ? 'text-ok' : g.ratingDelta < 0 ? 'text-danger' : 'text-muted'}`}>{g.ratingDelta === null ? '–' : signed(g.ratingDelta)}</td>
                      <td className="text-muted">{g.timeControl.label} {g.mode === 'AI' ? 'AI' : g.rated ? 'rated' : 'casual'}</td>
                      <td className="tabular text-muted">{Math.ceil(g.moves / 2)}</td>
                      <td className="text-muted">{g.endedAt ? timeAgo(g.endedAt) : ''}</td>
                      <td className="whitespace-nowrap text-right">
                        <Link to={`/review/${g.id}`} className="mr-2 text-glow hover:underline">Review</Link>
                        <a href={`${API_URL}/api/v1/games/${g.id}/pgn`} className="text-muted hover:text-white" aria-label="Download PGN"><Download size={14} className="inline" /></a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-3 flex items-center justify-end gap-2 text-sm">
              <Button size="sm" variant="ghost" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Prev</Button>
              <span className="text-muted">Page {games.page} of {games.totalPages}</span>
              <Button size="sm" variant="ghost" disabled={page >= games.totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
