// Classification icons: colour is never the only signal, every class has a symbol + label.
export const CLASS_META = {
  Best: { symbol: '★', color: '#46a758', label: 'Best' },
  Excellent: { symbol: '!!', color: '#3fb6a8', label: 'Excellent' },
  Good: { symbol: '!', color: '#8ab4f8', label: 'Good' },
  Inaccuracy: { symbol: '?!', color: '#f5d524', label: 'Inaccuracy' },
  Mistake: { symbol: '?', color: '#f59e24', label: 'Mistake' },
  Blunder: { symbol: '??', color: '#e5484d', label: 'Blunder' },
};

export default function ClassBadge({ cls, showLabel = true }) {
  const m = CLASS_META[cls];
  if (!m) return null;
  return (
    <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs font-semibold" style={{ background: `${m.color}22`, color: m.color }}>
      <span aria-hidden>{m.symbol}</span>
      {showLabel && m.label}
    </span>
  );
}
