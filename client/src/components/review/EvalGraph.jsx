import { Area, AreaChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis, ReferenceDot } from 'recharts';
import { CLASS_META } from './ClassBadge';

const toPawns = (e) => {
  if (!e) return 0;
  if (typeof e.mate === 'number') return e.mate >= 0 ? 10 : -10;
  return Math.max(-10, Math.min(10, (e.cp ?? 0) / 100));
};

/** Eval graph under the board (White above the line, Black below); click to jump to a position. */
export default function EvalGraph({ evals, moves, classifications, current, onSelect }) {
  const data = evals.map((e, ply) => {
    const v = toPawns(e);
    return { ply, v, up: Math.max(0, v), down: Math.min(0, v), san: ply ? moves[ply - 1]?.san : 'Start' };
  });
  const marks = (classifications ?? [])
    .map((c, i) => ({ c, ply: i + 1 }))
    .filter((x) => x.c === 'Blunder' || x.c === 'Mistake');

  return (
    <div className="h-32 w-full cursor-pointer" aria-label="Evaluation graph, click to jump to a move">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} onClick={(s) => s?.activeLabel !== undefined && onSelect?.(Number(s.activeLabel))} margin={{ top: 6, right: 6, left: -28, bottom: 0 }}>
          <XAxis dataKey="ply" hide />
          <YAxis domain={[-10, 10]} ticks={[-5, 0, 5]} tick={{ fill: '#9fbdb3', fontSize: 10 }} />
          <Tooltip
            contentStyle={{ background: '#0d2427', border: '1px solid #2c4d48', fontSize: 12 }}
            labelFormatter={(p) => (p ? `Move ${Math.ceil(p / 2)}${p % 2 ? '.' : '...'} ${data[p]?.san}` : 'Start')}
            formatter={(v) => [(v > 0 ? '+' : '') + v.toFixed(2), 'Eval']}
          />
          {/* White advantage above the line, Black advantage below; the stroke is the eval itself. */}
          <Area type="linear" dataKey="up" stroke="none" fill="#f2efe4" fillOpacity={0.75} baseValue={0} isAnimationActive={false} tooltipType="none" />
          <Area type="linear" dataKey="down" stroke="none" fill="#020a0a" fillOpacity={0.7} baseValue={0} isAnimationActive={false} tooltipType="none" />
          <Area type="linear" dataKey="v" stroke="#b9ffdc" strokeWidth={1.5} fill="none" isAnimationActive={false} />
          <ReferenceLine y={0} stroke="#73998d" />
          {current !== undefined && <ReferenceLine x={current} stroke="#b9ffdc" strokeDasharray="3 3" />}
          {marks.map((m) => (
            <ReferenceDot key={m.ply} x={m.ply} y={data[m.ply]?.v ?? 0} r={3.5} fill={CLASS_META[m.c].color} stroke="none" />
          ))}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
