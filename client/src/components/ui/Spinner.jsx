const RING = 'radial-gradient(circle, transparent 50%, #000 53%, #000 72%, transparent 75%)';

/** Loading indicator: a small reactor-style ring of light around a glowing core. */
export default function Spinner({ label = 'Loading' }) {
  return (
    <div className="flex items-center justify-center gap-3 p-10 text-xs uppercase tracking-[0.3em] text-muted" role="status">
      <span aria-hidden className="relative h-7 w-7 shrink-0">
        <span
          className="absolute inset-0 animate-spin rounded-full [animation-duration:2.4s]"
          style={{ background: 'repeating-conic-gradient(#b9ffdc 0 22deg, transparent 22deg 36deg)', WebkitMask: RING, mask: RING, filter: 'drop-shadow(0 0 4px #8ef2c3)' }}
        />
        <span className="absolute inset-[34%] rounded-full bg-[#e6fff4] shadow-[0_0_12px_4px_#8ef2c3aa]" />
      </span>
      <span>{label}…</span>
    </div>
  );
}
