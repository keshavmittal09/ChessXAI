import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Card from '@/components/ui/Card';
import Segmented from '@/components/ui/Segmented';
import Spinner from '@/components/ui/Spinner';
import Button from '@/components/ui/Button';
import { get } from '@/lib/api';

export default function Leaderboard() {
  const [cat, setCat] = useState('blitz');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);

  useEffect(() => {
    setData(null);
    get(`/leaderboard?category=${cat}&page=${page}&limit=20`).then(setData).catch(() => setData({ items: [], page: 1, totalPages: 1 }));
  }, [cat, page]);

  return (
    <Card title="Leaderboard" action={<div className="w-64"><Segmented label="Category" value={cat} onChange={(c) => { setCat(c); setPage(1); }} options={['bullet', 'blitz', 'rapid'].map((c) => ({ value: c, label: c[0].toUpperCase() + c.slice(1) }))} /></div>}>
      {!data ? <Spinner /> : (
        <>
          <table className="w-full text-sm">
            <thead className="text-left text-muted"><tr><th className="py-2 font-normal">#</th><th className="font-normal">Player</th><th className="font-normal">Rating</th><th className="font-normal">Games</th><th className="font-normal">W / L / D</th></tr></thead>
            <tbody className="divide-y divide-line/50">
              {data.items.map((r) => (
                <tr key={r.username}>
                  <td className="py-2 tabular text-muted">{r.rank <= 3 ? ['🥇', '🥈', '🥉'][r.rank - 1] : r.rank}</td>
                  <td><Link to={`/u/${r.username}`} className="font-semibold hover:underline">{r.username}</Link></td>
                  <td className="font-bold tabular">{r.rating}</td>
                  <td className="tabular text-muted">{r.games}</td>
                  <td className="tabular text-muted">{r.stats.wins} / {r.stats.losses} / {r.stats.draws}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mt-3 flex items-center justify-end gap-2 text-sm">
            <Button size="sm" variant="ghost" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Prev</Button>
            <span className="text-muted">Page {data.page} of {data.totalPages}</span>
            <Button size="sm" variant="ghost" disabled={page >= data.totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
          </div>
        </>
      )}
    </Card>
  );
}
