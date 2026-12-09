// The Six Stones: profile achievements, each earned by a real feat on the board (computed by the server).
const STONES = [
  { key: 'space', name: 'Space', color: '#4f8dff', feat: 'Played bullet, blitz and rapid' },
  { key: 'mind', name: 'Mind', color: '#ffd23f', feat: 'Reached 1400 in any category' },
  { key: 'reality', name: 'Reality', color: '#ff4d5e', feat: 'Delivered a checkmate' },
  { key: 'power', name: 'Power', color: '#a65cff', feat: 'Won 10 games' },
  { key: 'time', name: 'Time', color: '#3ddc84', feat: 'Won on the clock' },
  { key: 'soul', name: 'Soul', color: '#ff9a3c', feat: 'Defeated the Oracle at level 6+' },
];

function Gem({ color, earned, id }) {
  return (
    <svg viewBox="0 0 40 48" className="h-12 w-10" aria-hidden style={earned ? { filter: `drop-shadow(0 0 8px ${color}aa) drop-shadow(0 0 2px ${color})` } : undefined}>
      <defs>
        <radialGradient id={id} cx="40%" cy="35%" r="70%">
          <stop offset="0" stopColor="#fff" stopOpacity={earned ? 0.9 : 0.15} />
          <stop offset="0.35" stopColor={earned ? color : '#3a5651'} />
          <stop offset="1" stopColor={earned ? '#0b1416' : '#132826'} />
        </radialGradient>
      </defs>
      <polygon points="20,2 36,14 32,40 20,46 8,40 4,14" fill={`url(#${id})`} stroke={earned ? color : '#4a6b64'} strokeWidth="1" strokeDasharray={earned ? undefined : '2 2'} />
      <g stroke={earned ? '#ffffff55' : '#ffffff18'} strokeWidth="0.8" fill="none">
        <polyline points="4,14 14,17 20,2 26,17 36,14" />
        <polyline points="14,17 20,30 26,17" />
        <polyline points="8,40 20,30 32,40" />
        <line x1="20" y1="30" x2="20" y2="46" />
      </g>
    </svg>
  );
}

export default function SixStones({ stones, mine }) {
  if (!stones) return null;
  const count = STONES.filter((s) => stones[s.key]).length;
  return (
    <section className="realm-panel p-4" aria-labelledby="stones-h">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="realm-caption">Infinity · {count} / 6 collected</p>
          <h2 id="stones-h" className="font-display text-2xl">The Six Stones</h2>
        </div>
        <p className="font-display text-sm italic text-muted">
          {count === 6 ? '“Perfectly balanced, as all things should be.”' : mine ? 'Each stone is earned on the board.' : 'Earned on the board, one feat at a time.'}
        </p>
      </div>
      <ul className="grid grid-cols-3 gap-3 sm:grid-cols-6">
        {STONES.map((s) => {
          const earned = Boolean(stones[s.key]);
          return (
            <li key={s.key} className={`flex flex-col items-center gap-1 text-center ${earned ? '' : 'opacity-60'}`} title={`${s.name} Stone: ${s.feat}`}>
              <Gem color={s.color} earned={earned} id={`gem-${s.key}`} />
              <span className="text-xs font-semibold uppercase tracking-[0.18em]" style={earned ? { color: s.color } : undefined}>{s.name}</span>
              <span className="text-[11px] leading-tight text-muted">{earned ? s.feat : `Locked · ${s.feat.toLowerCase()}`}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Oracle strength shown as stones: more of the six light up as the level rises (all six at the top). */
export function StonePips({ level, max = 8, className = '' }) {
  const lit = Math.min(6, Math.ceil((level * 6) / max));
  return (
    <span className={`inline-flex items-center gap-1.5 ${className}`} aria-label={`${lit} of 6 stones`} title={`${lit} of 6 stones`}>
      {STONES.map((s, i) => (
        <span
          key={s.key}
          className={`h-2.5 w-2.5 rotate-45 transition-[background,box-shadow,opacity] duration-300 ${i < lit ? '' : 'opacity-30'} ${i < lit && level === max ? 'animate-pulse' : ''}`}
          style={i < lit ? { background: s.color, boxShadow: `0 0 8px ${s.color}` } : { border: '1px solid #4a6b64' }}
        />
      ))}
    </span>
  );
}
