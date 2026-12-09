import { formatClock } from '@/lib/format';

export default function Clock({ ms, active, label }) {
  const low = ms < 10_000;
  return (
    <div
      role="timer"
      aria-label={`${label} clock ${formatClock(ms)}`}
      className={`tabular min-w-[104px] rounded-md px-3 py-1.5 text-right font-mono text-2xl font-semibold transition-colors ${
        active ? (low ? 'bg-danger text-white' : 'bg-board-light text-black') : 'bg-surface-2 text-muted'
      }`}
    >
      {formatClock(ms)}
    </div>
  );
}
