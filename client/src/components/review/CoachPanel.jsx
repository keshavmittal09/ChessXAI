import { useState } from 'react';
import { Sparkles, Target } from 'lucide-react';
import { post } from '@/lib/api';
import ClassBadge from './ClassBadge';
import Button from '@/components/ui/Button';

export default function CoachPanel({ gameId, ply, move, cls, loss, bestSan, myColor, onJump }) {
  const [explanations, setExplanations] = useState({});
  const [loading, setLoading] = useState(false);
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState('');

  async function explain() {
    setLoading(true);
    setError('');
    try {
      const r = await post('/coach/explain', { gameId, ply });
      setExplanations((s) => ({ ...s, [ply]: r }));
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  async function loadSummary() {
    setLoading(true);
    setError('');
    try {
      setSummary(await post('/coach/summary', { gameId, color: myColor ?? 'w' }));
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  const ex = explanations[ply];
  return (
    <section className="space-y-3 rounded-lg bg-surface p-3" aria-labelledby="coach-h">
      <div className="flex items-center justify-between">
        <h2 id="coach-h" className="flex items-center gap-2 font-semibold">
          <Sparkles size={16} className="text-accent" /> AI Coach
        </h2>
        <Button size="sm" variant="ghost" onClick={loadSummary} disabled={loading}>
          <Target size={14} /> Game summary
        </Button>
      </div>

      {ply > 0 && move ? (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="font-mono font-semibold">
              {Math.ceil(ply / 2)}
              {ply % 2 ? '.' : '...'} {move.san}
            </span>
            <ClassBadge cls={cls} />
            {loss > 0.05 && <span className="text-muted">−{loss.toFixed(2)} pawns</span>}
            {bestSan && bestSan !== move.san && <span className="text-muted">Best: <b className="font-mono text-white">{bestSan}</b></span>}
          </div>
          {ex ? (
            <p className="rounded-md bg-surface-2 p-3 text-sm leading-relaxed" aria-live="polite">
              {ex.text}
              <span className="mt-2 block text-xs text-muted">
                {ex.source === 'llm' ? 'Written by the AI coach from engine data' : 'Engine-grounded explanation'}
              </span>
            </p>
          ) : (
            <Button onClick={explain} disabled={loading} className="w-full">
              {loading ? 'Thinking…' : 'Explain this move'}
            </Button>
          )}
        </div>
      ) : (
        <p className="text-sm text-muted">Select a move to get an explanation.</p>
      )}

      {error && <p className="text-sm text-danger">{error}</p>}

      {summary && (
        <div className="space-y-2 border-t border-line pt-3 text-sm">
          <h3 className="font-semibold">Key moments ({summary.color === 'w' ? 'White' : 'Black'})</h3>
          {summary.keyMoments.length === 0 && <p className="text-muted">No real mistakes. Nicely played.</p>}
          {summary.keyMoments.map((k) => (
            <button key={k.ply} onClick={() => onJump?.(k.ply)} className="block w-full rounded-md bg-surface-2 p-2 text-left hover:bg-line">
              <span className="mr-2 font-mono font-semibold">{Math.ceil(k.ply / 2)}{k.ply % 2 ? '.' : '...'} {k.san}</span>
              <ClassBadge cls={k.classification} />
              <span className="mt-1 block text-muted">{k.text}</span>
            </button>
          ))}
          <p className="rounded-md border border-accent/40 bg-accent/10 p-2">
            <b className="text-accent">Practise:</b> {summary.practise}
          </p>
        </div>
      )}
    </section>
  );
}
