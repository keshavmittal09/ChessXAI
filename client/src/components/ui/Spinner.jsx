export default function Spinner({ label = 'Loading' }) {
  return (
    <div className="flex items-center justify-center gap-2 p-6 text-muted" role="status">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-line border-t-accent" />
      <span>{label}…</span>
    </div>
  );
}
