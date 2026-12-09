import { useEffect, useRef } from 'react';
import { CLASS_META } from '@/components/review/ClassBadge';

/**
 * SAN move list in pairs. Optional per-move classification + click-to-select (review).
 * `current` = currently viewed ply (1-based), used for highlighting.
 */
export default function MoveList({ moves, current, onSelect, classifications, className = '' }) {
  const endRef = useRef(null);
  useEffect(() => {
    if (!onSelect) endRef.current?.scrollIntoView({ block: 'nearest' });
  }, [moves.length, onSelect]);

  const rows = [];
  for (let i = 0; i < moves.length; i += 2) rows.push([i, moves[i], moves[i + 1]]);

  const cell = (m, ply) => {
    if (!m) return <span />;
    const cls = classifications?.[ply - 1];
    const meta = cls ? CLASS_META[cls] : null;
    const active = current === ply;
    return (
      <button
        type="button"
        onClick={() => onSelect?.(ply)}
        disabled={!onSelect}
        aria-current={active ? 'step' : undefined}
        aria-label={`${Math.ceil(ply / 2)}${ply % 2 ? '.' : '...'} ${m.san}${cls ? `, ${cls}` : ''}`}
        className={`flex items-center justify-between gap-1 rounded px-2 py-0.5 text-left font-mono text-sm ${
          active ? 'bg-accent text-ink' : 'hover:bg-surface-2'
        } ${onSelect ? 'cursor-pointer' : 'cursor-default'}`}
      >
        <span>{m.san}</span>
        {meta && meta.symbol && (
          <span className="text-xs font-bold" style={{ color: active ? '#102923' : meta.color }} aria-hidden>
            {meta.symbol}
          </span>
        )}
      </button>
    );
  };

  return (
    <ol className={`grid grid-cols-[2.2rem_1fr_1fr] gap-y-0.5 overflow-y-auto text-sm ${className}`} aria-label="Move list">
      {rows.length === 0 && <li className="col-span-3 px-2 py-3 text-muted">No moves yet</li>}
      {rows.map(([i, w, b]) => (
        <li key={i} className="contents">
          <span className="px-1 py-0.5 text-muted tabular">{i / 2 + 1}.</span>
          {cell(w, i + 1)}
          {cell(b, i + 2)}
        </li>
      ))}
      <li ref={endRef} className="col-span-3" aria-hidden />
    </ol>
  );
}
