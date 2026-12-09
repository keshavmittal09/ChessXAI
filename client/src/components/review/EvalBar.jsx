import { formatEvalCp } from '@/lib/format';

/** Vertical eval bar beside the board. `ev` is White POV {cp|mate}. */
export default function EvalBar({ ev, orientation = 'white' }) {
  let pct = 50;
  if (ev) {
    if (typeof ev.mate === 'number') pct = ev.mate > 0 || (ev.mate === 0 && (ev.cp ?? 0) > 0) ? 100 : 0;
    else pct = 50 + 50 * (2 / (1 + Math.exp(-0.004 * (ev.cp ?? 0))) - 1);
  }
  const whiteOnBottom = orientation === 'white';
  return (
    <div
      className="relative w-5 shrink-0 overflow-hidden rounded bg-[#0b2428] border border-line sm:w-6"
      role="meter"
      aria-label={`Evaluation ${formatEvalCp(ev)}`}
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className="absolute left-0 right-0 bg-[#f2f0ea] transition-all duration-300"
        style={whiteOnBottom ? { bottom: 0, height: `${pct}%` } : { top: 0, height: `${pct}%` }}
      />
      <span
        className={`absolute left-0 right-0 text-center text-[9px] font-bold ${pct >= 50 === whiteOnBottom ? 'bottom-1 text-black' : 'top-1 text-white'}`}
      >
        {formatEvalCp(ev).replace('+', '')}
      </span>
    </div>
  );
}
