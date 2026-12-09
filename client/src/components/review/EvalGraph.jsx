import { Area, AreaChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis, ReferenceDot } from 'recharts';
import { CLASS_META } from './ClassBadge';

const toPawns = (e) => {
  if (!e) return 0;
  if (typeof e.mate === 'number') return e.mate >= 0 ? 10 : -10;
  return Math.max(-10, Math.min(10, (e.cp ?? 0) / 100));
};

/** Eval graph under the board; click a point to jump to that position. */
export default function EvalGraph({ evals, moves, classifications, current, onSelect }) {
  const data = evals.map((e, ply) => ({ ply, v: toPawns(e), san: ply ? moves[ply - 1]?.san : 'Start' }));
  const marks = (classifications ?? [])
    .map((c, i) => ({ c, ply: i + 1 }))
    .filter((x) => x.c === 'Blunder' || x.c === 'Mistake');

  return (
    <div className="h-36 w-full rounded-md bg-surface p-1" aria-label="Evaluation graph">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} onClick={(s) => s?.activeLabel !== undefined && onSelect?.(Number(s.activeLabel))} margin={{ top: 6, right: 6, left: -28, bottom: 0 }}>
          <defs>
            <linearGradient id="evalFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="50%" stopColor="#f2f0ea" stopOpacity={0.85} />
              <stop offset="50%" stopColor="#f2f0ea" stopOpacity={0.15} />
            </linearGradient>
          </defs>
          <XAxis dataKey="ply" hide />
          <YAxis domain={[-10, 10]} ticks={[-5, 0, 5]} tick={{ fill: '#a39e93', fontSize: 10 }} />
          <ReferenceLine y={0} stroke="#5a5650" />
          <Tooltip
            contentStyle={{ background: '#262421', border: '1px solid #3a3733', fontSize: 12 }}
            labelFormatter={(p) => (p ? `Move ${Math.ceil(p / 2)}${p % 2 ? '.' : '...'} ${data[p]?.san}` : 'Start')}
            formatter={(v) => [(v > 0 ? '+' : '') + v.toFixed(2), 'Eval']}
          />
          <Area type="monotone" dataKey="v" stroke="#F5A524" strokeWidth={1.5} fill="url(#evalFill)" baseValue={-10} isAnimationActive={false} />
          {current !== undefined && <ReferenceLine x={current} stroke="#F5A524" strokeDasharray="3 3" />}
          {marks.map((m) => (
            <ReferenceDot key={m.ply} x={m.ply} y={data[m.ply]?.v ?? 0} r={3.5} fill={CLASS_META[m.c].color} stroke="none" />
          ))}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
