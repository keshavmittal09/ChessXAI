import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { post } from '@/lib/api';
import ClassBadge from './ClassBadge';
import Button from '@/components/ui/Button';

/**
 * COACH-1. Every move has an instant engine-grounded note (computed server-side with the analysis).
 * "Ask the Oracle" upgrades it to an LLM explanation that is checked against the engine's moves
 * and cached for everyone.
 */
export default function CoachPanel({ gameId, ply, move, cls, loss, bestSan, note, coached, summary, onJump, onFirstMistake }) {
  const [ai, setAi] = useState(coached ?? {});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function ask() {
    setLoading(true);
    setError('');
    try {
      const r = await post('/coach/explain', { gameId, ply });
      setAi((s) => ({ ...s, [ply]: r.source === 'engine' ? null : r.text }));
      if (r.source === 'engine') setError('The AI coach is unavailable right now; the engine note above is exact.');
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  const aiText = ai[ply];
  return (
    <section className="space-y-3 border border-line/70 bg-[#0a2023aa] p-3" aria-labelledby="coach-h">
      <div>
        <p className="realm-caption">AI coach</p>
        <h2 id="coach-h" className="flex items-center gap-2 font-display text-xl">
          <Sparkles size={16} className="text-glow" /> The Oracle speaks
        </h2>
      </div>

      {ply > 0 && move ? (
        <div className="space-y-2" aria-live="polite">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="font-mono font-semibold">
              {Math.ceil(ply / 2)}
              {ply % 2 ? '.' : '...'} {move.san}
            </span>
            <ClassBadge cls={cls} />
            {loss > 0.05 && <span className="text-muted">−{loss.toFixed(1)} pawns</span>}
            {bestSan && bestSan !== move.san && (
              <span className="text-muted">
                Best: <b className="font-mono text-ok">{bestSan}</b>
              </span>
            )}
          </div>
          {note && <p className="text-sm leading-relaxed text-[#d0e1db]">{note}</p>}
          {aiText ? (
            <p className="border-l-2 border-glow/60 bg-surface-2/60 p-3 text-sm leading-relaxed">
              {aiText}
              <span className="mt-1 block text-[10px] uppercase tracking-[0.2em] text-muted">AI coach · checked against the engine line</span>
            </p>
          ) : (
            <Button size="sm" variant="ghost" onClick={ask} disabled={loading}>
              <Sparkles size={13} /> {loading ? 'The Oracle is thinking…' : 'Ask the Oracle to explain'}
            </Button>
          )}
          {error && <p className="text-xs text-muted">{error}</p>}
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-muted">Step through the moves with ← → or click a key moment. Every move gets an explanation.</p>
          {onFirstMistake && (
            <Button size="md" onClick={onFirstMistake} className="w-full">
              Show my first mistake
            </Button>
          )}
        </div>
      )}

      {summary && (
        <div className="space-y-2 border-t border-line pt-3 text-sm">
          <p className="realm-caption">Your lesson from this game</p>
          {summary.keyMoments.length === 0 ? (
            <p className="text-muted">No real turning points from your side. Nicely played.</p>
          ) : (
            <ul className="space-y-1">
              {summary.keyMoments.map((k) => (
                <li key={k.ply}>
                  <button onClick={() => onJump?.(k.ply)} className={`flex w-full cursor-pointer items-center gap-2 px-2 py-1.5 text-left hover:bg-surface-2 ${k.ply === ply ? 'bg-surface-2' : ''}`}>
                    <span className="font-mono font-semibold">
                      {Math.ceil(k.ply / 2)}
                      {k.ply % 2 ? '.' : '...'} {k.san}
                    </span>
                    <ClassBadge cls={k.classification} showLabel={false} />
                    {k.best && <span className="text-xs text-muted">better {k.best}</span>}
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className="border border-glow/30 bg-glow/5 p-2">
            <b className="text-glow">Practise:</b> {summary.practise}
          </p>
        </div>
      )}
    </section>
  );
}
