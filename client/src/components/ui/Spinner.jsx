export default function Spinner({ label = 'Loading' }) {
  return (
    <div className="flex items-center justify-center gap-3 p-10 text-xs uppercase tracking-[0.3em] text-muted" role="status">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-line border-t-glow" />
      <span>{label}…</span>
    </div>
  );
}
