import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import Card from '@/components/ui/Card';
import SceneHeader from '@/components/realm/SceneHeader';
import Button from '@/components/ui/Button';
import Segmented from '@/components/ui/Segmented';
import { get, patch } from '@/lib/api';
import { signed, timeAgo } from '@/lib/format';

export default function Admin() {
  const [stats, setStats] = useState(null);
  const loadStats = useCallback(() => get('/admin/stats').then(setStats).catch((e) => toast.error(e.message)), []);
  useEffect(() => {
    loadStats();
    const id = setInterval(loadStats, 5000);
    return () => clearInterval(id);
  }, [loadStats]);

  const kpis = stats
    ? [
        ['Online users', stats.onlineUsers],
        ['Live games', stats.liveGames],
        ['Games today', stats.gamesToday],
        ['Total users', stats.users],
        ['Flagged', stats.flagged],
        ['Open reports', stats.openReports],
      ]
    : [];

  return (
    <div className="space-y-4">
      <SceneHeader caption="The Citadel · Keepers of order" kicker="Admin · Level 7 clearance" title="Command Centre" className="!mb-0" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {kpis.map(([k, v]) => (
          <Card key={k}><p className="text-[10px] uppercase tracking-[0.2em] text-muted">{k}</p><p className="font-display text-4xl text-accent tabular">{v}</p></Card>
        ))}
      </div>
      <Reports onChange={loadStats} />
      <Users onChange={loadStats} />
      <Games />
    </div>
  );
}

function Reports({ onChange }) {
  const [status, setStatus] = useState('OPEN');
  const [data, setData] = useState(null);
  const load = useCallback(() => get(`/admin/reports?status=${status}&limit=50`).then(setData), [status]);
  useEffect(() => {
    load();
  }, [load]);
  async function setReport(id, s) {
    await patch(`/admin/reports/${id}`, { status: s });
    toast.success(`Report ${s.toLowerCase()}`);
    load();
    onChange();
  }
  return (
    <Card title="Reports queue" action={<div className="w-72"><Segmented label="Status" value={status} onChange={setStatus} options={['OPEN', 'ACTIONED', 'DISMISSED'].map((s) => ({ value: s, label: s[0] + s.slice(1).toLowerCase() }))} /></div>}>
      {!data?.items.length ? <p className="text-sm text-muted">Nothing here.</p> : (
        <ul className="divide-y divide-line/50 text-sm">
          {data.items.map((r) => (
            <li key={r._id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <div className="min-w-0">
                <p><b>{r.reporterId?.username}</b> reported <Link to={`/u/${r.reportedId?.username}`} className="font-semibold text-accent">{r.reportedId?.username}</Link>{r.reportedId?.flagged && <span className="ml-2 rounded bg-danger/20 px-1.5 text-xs text-danger">flagged</span>} <span className="text-muted">· {timeAgo(r.createdAt)}</span></p>
                <p className="text-muted">{r.reason}</p>
                {r.gameId && <Link to={`/review/${r.gameId}`} className="text-xs text-accent">Open game</Link>}
              </div>
              {r.status === 'OPEN' && (
                <span className="flex gap-2">
                  <Button size="sm" onClick={() => setReport(r._id, 'ACTIONED')}>Mark actioned</Button>
                  <Button size="sm" variant="ghost" onClick={() => setReport(r._id, 'DISMISSED')}>Dismiss</Button>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function Users({ onChange }) {
  const [search, setSearch] = useState('');
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const load = useCallback(
    () => get(`/admin/users?page=${page}&limit=10&search=${encodeURIComponent(search)}${flaggedOnly ? '&flagged=true' : ''}`).then(setData),
    [page, search, flaggedOnly],
  );
  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);
  async function update(u, body, msg) {
    try {
      await patch(`/admin/users/${u.id}`, body);
      toast.success(msg);
      load();
      onChange();
    } catch (e) {
      toast.error(e.message);
    }
  }
  return (
    <Card
      title="Users"
      action={
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-1 text-sm text-muted"><input type="checkbox" checked={flaggedOnly} onChange={(e) => { setFlaggedOnly(e.target.checked); setPage(1); }} /> Flagged only</label>
          <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search…" aria-label="Search users" className="realm-input !w-40 !py-1.5 text-sm" />
        </div>
      }
    >
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-muted"><tr><th className="py-2 font-normal">User</th><th className="font-normal">Email</th><th className="font-normal">Blitz</th><th className="font-normal">Role</th><th className="font-normal">Status</th><th /></tr></thead>
          <tbody className="divide-y divide-line/50">
            {data?.items.map((u) => (
              <tr key={u.id}>
                <td className="py-2"><Link to={`/u/${u.username}`} className="font-semibold hover:underline">{u.username}</Link></td>
                <td className="text-muted">{u.email}</td>
                <td className="tabular">{u.ratings.blitz}</td>
                <td className="text-muted">{u.role}</td>
                <td>
                  {u.isBanned && <span className="mr-1 rounded bg-danger/20 px-1.5 text-xs text-danger">banned</span>}
                  {u.flagged && <span className="rounded bg-accent/20 px-1.5 text-xs text-accent" title={u.flagReason ?? ''}>flagged</span>}
                  {u.flagReason && <p className="text-xs text-muted">{u.flagReason}</p>}
                </td>
                <td className="whitespace-nowrap py-1 text-right">
                  {u.flagged && <Button size="sm" variant="ghost" className="mr-1" onClick={() => update(u, { flagged: false }, 'Flag cleared')}>Clear flag</Button>}
                  {u.role !== 'ADMIN' && (u.isBanned
                    ? <Button size="sm" variant="ghost" onClick={() => update(u, { isBanned: false }, `${u.username} unbanned`)}>Unban</Button>
                    : <Button size="sm" variant="danger" onClick={() => update(u, { isBanned: true }, `${u.username} banned`)}>Ban</Button>)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {data && (
        <div className="mt-3 flex items-center justify-end gap-2 text-sm">
          <Button size="sm" variant="ghost" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Prev</Button>
          <span className="text-muted">Page {data.page} of {data.totalPages}</span>
          <Button size="sm" variant="ghost" disabled={page >= data.totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
        </div>
      )}
    </Card>
  );
}

function Games() {
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const load = useCallback(() => get(`/admin/games?page=${page}&limit=10`).then(setData), [page]);
  useEffect(() => {
    load();
  }, [load]);
  async function voidGame(id) {
    if (!window.confirm('Void this game and revert both rating changes?')) return;
    try {
      await patch(`/admin/games/${id}/void`);
      toast.success('Game voided, ratings reverted');
      load();
    } catch (e) {
      toast.error(e.message);
    }
  }
  return (
    <Card title="Recent games">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-muted"><tr><th className="py-2 font-normal">Players</th><th className="font-normal">Result</th><th className="font-normal">Δ Rating</th><th className="font-normal">Status</th><th className="font-normal">When</th><th /></tr></thead>
          <tbody className="divide-y divide-line/50">
            {data?.items.map((g) => (
              <tr key={g.id}>
                <td className="py-2">{g.white} vs {g.black} <span className="text-xs text-muted">{g.category}{g.rated ? ' rated' : ''}</span></td>
                <td>{g.result ?? '–'} <span className="text-xs text-muted">{g.endReason}</span></td>
                <td className="tabular text-muted">{g.ratingDelta?.w !== undefined && g.ratingDelta?.w !== null ? `${signed(g.ratingDelta.w)} / ${signed(g.ratingDelta.b)}` : '–'}</td>
                <td>{g.status === 'VOIDED' ? <span className="text-danger">VOIDED</span> : g.status}</td>
                <td className="text-muted">{timeAgo(g.createdAt)}</td>
                <td className="whitespace-nowrap text-right">
                  {g.status === 'FINISHED' && <Button size="sm" variant="danger" onClick={() => voidGame(g.id)}>Void</Button>}
                  {['WAITING', 'ACTIVE'].includes(g.status) && <Link to={`/watch/${g.id}`} className="text-accent">Watch</Link>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {data && (
        <div className="mt-3 flex items-center justify-end gap-2 text-sm">
          <Button size="sm" variant="ghost" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Prev</Button>
          <span className="text-muted">Page {data.page} of {data.totalPages}</span>
          <Button size="sm" variant="ghost" disabled={page >= data.totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
        </div>
      )}
    </Card>
  );
}
