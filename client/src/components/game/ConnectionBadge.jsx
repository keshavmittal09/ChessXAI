const META = {
  connected: { color: 'bg-ok', text: 'Connected' },
  reconnecting: { color: 'bg-accent', text: 'Reconnecting…' },
  offline: { color: 'bg-danger', text: 'Offline' },
};

export default function ConnectionBadge({ status }) {
  const m = META[status] ?? META.reconnecting;
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-2.5 py-1 text-xs" role="status" aria-live="polite">
      <span className={`h-2 w-2 rounded-full ${m.color} ${status !== 'connected' ? 'animate-pulse' : ''}`} />
      {m.text}
    </span>
  );
}
