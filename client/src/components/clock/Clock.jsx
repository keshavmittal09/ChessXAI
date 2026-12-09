import { formatClock } from '@/lib/format';

export default function Clock({ ms, active, label }) {
  const low = ms < 10_000;
  return (
    <div
      role="timer"
      aria-label={`${label} clock ${formatClock(ms)}`}
      className={`tabular min-w-[104px] px-3 py-1 text-right font-mono text-2xl font-bold transition-colors ${
        active ? (low ? 'bg-danger text-ink' : 'bg-[#e0f4df] text-ink shadow-[0_0_18px_#b9ffdc55]') : 'text-muted'
      }`}
    >
      {formatClock(ms)}
    </div>
  );
}
