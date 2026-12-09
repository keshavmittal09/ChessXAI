export const PIECE_CODES = ['wK', 'wQ', 'wR', 'wB', 'wN', 'wP', 'bK', 'bQ', 'bR', 'bB', 'bN', 'bP'];
export const pieceSrc = (code) => `/pieces/${code}.svg`;

// Black pieces have no light outline, so on the dark UI they get a faint moonlit rim.
const RIM = 'drop-shadow(0 0 0.7px #e3f1e9) drop-shadow(0 0 0.7px #e3f1e9)';

/** One piece from the board's Merida set, for use outside the board (player bars, pickers, headings). */
export default function PieceIcon({ code, className = 'h-6 w-6', label, style, rim = code?.[0] === 'b' }) {
  return (
    <img
      src={pieceSrc(code)}
      alt={label ?? ''}
      aria-hidden={label ? undefined : true}
      draggable={false}
      className={`inline-block shrink-0 select-none ${className}`}
      style={rim ? { filter: RIM, ...style } : style}
    />
  );
}

/** A piece rendered as a moonlit stone silhouette (decorative hero art). Size it with className. */
export function PieceStatue({ type = 'N', className = '', style }) {
  const mask = `url(${pieceSrc(`b${type}`)}) center / contain no-repeat`;
  return (
    <div
      aria-hidden
      className={`aspect-square ${className}`}
      style={{
        WebkitMask: mask,
        mask,
        background: 'linear-gradient(105deg,#183e3b 0%,#81b8a6 30%,#e0f4e6 50%,#5f9686 72%,#142e30 100%)',
        ...style,
      }}
    />
  );
}
