// Classification icons: colour is never the only signal, every class has a symbol + label.
export const CLASS_META = {
  Best: { symbol: '★', color: '#7fd6a4', label: 'Best' },
  Excellent: { symbol: '!!', color: '#5fd0c0', label: 'Excellent' },
  Good: { symbol: '!', color: '#9cc4f0', label: 'Good' },
  Inaccuracy: { symbol: '?!', color: '#f2d36b', label: 'Inaccuracy' },
  Mistake: { symbol: '?', color: '#f5a54a', label: 'Mistake' },
  Blunder: { symbol: '??', color: '#ff7a6a', label: 'Blunder' },
};

export default function ClassBadge({ cls, showLabel = true }) {
  const m = CLASS_META[cls];
  if (!m) return null;
  return (
    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-xs font-semibold" style={{ background: `${m.color}22`, color: m.color }}>
      <span aria-hidden>{m.symbol}</span>
      {showLabel && m.label}
    </span>
  );
}
