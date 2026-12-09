import { useEffect, useState } from 'react';
import PieceIcon from '@/components/board/PieceIcon';
import { Link } from 'react-router-dom';
import SceneHeader from '@/components/realm/SceneHeader';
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
    <div className="mx-auto max-w-[820px] p-[clamp(14px,3vw,36px)]" style={{ background: '#102526a8', backdropFilter: 'blur(3px)' }}>
      <SceneHeader caption="The Ascent · Monuments of glory" kicker="Leaderboard" title="Hall of Legends" />
      <div className="mb-4 max-w-sm">
        <Segmented label="Rating category" value={cat} onChange={(c) => { setCat(c); setPage(1); }} options={['bullet', 'blitz', 'rapid'].map((c) => ({ value: c, label: c[0].toUpperCase() + c.slice(1) }))} />
      </div>
      {!data ? (
        <Spinner />
      ) : (
        <>
          <table className="w-full border-separate border-spacing-y-1 text-sm">
            <thead className="text-left text-[10px] uppercase tracking-[0.25em] text-muted">
              <tr>
                <th className="px-3 py-2 font-normal">Rank</th>
                <th className="font-normal">Player</th>
                <th className="font-normal">Rating</th>
                <th className="hidden font-normal sm:table-cell">Games</th>
                <th className="hidden pr-3 font-normal sm:table-cell">W / L / D</th>
              </tr>
            </thead>
            <tbody>
              {data.items.length === 0 && (
                <tr><td colSpan={5} className="px-3 py-6 text-muted">No rated {cat} games yet. Be the first legend.</td></tr>
              )}
              {data.items.map((r) => (
                <tr key={r.username} className="bg-gradient-to-r from-[#102526dc] to-[#10252655]">
                  <td className="px-3 py-3 font-display text-lg tabular text-accent"><span className="inline-flex items-center gap-2">{String(r.rank).padStart(2, '0')}{r.rank <= 3 && <PieceIcon code={['wQ', 'wR', 'wB'][r.rank - 1]} label={`Rank ${r.rank}`} className="h-5 w-5" />}</span></td>
                  <td>
                    <Link to={`/u/${r.username}`} className="font-semibold tracking-wide hover:underline">{r.username}</Link>
                    {r.rank === 1 && page === 1 && <span className="ml-2 hidden text-[10px] uppercase tracking-[0.22em] text-[#e9c46a] sm:inline">Sorcerer Supreme</span>}
                  </td>
                  <td className="font-display text-xl tabular">{r.rating}</td>
                  <td className="hidden tabular text-muted sm:table-cell">{r.games}</td>
                  <td className="hidden pr-3 tabular text-muted sm:table-cell">{r.stats.wins} / {r.stats.losses} / {r.stats.draws}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mt-4 flex items-center justify-end gap-2 text-sm">
            <Button size="sm" variant="ghost" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Prev</Button>
            <span className="text-muted">Page {data.page} of {data.totalPages}</span>
            <Button size="sm" variant="ghost" disabled={page >= data.totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
          </div>
        </>
      )}
    </div>
  );
}
