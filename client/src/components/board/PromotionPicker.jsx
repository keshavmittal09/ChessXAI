import PieceIcon from './PieceIcon';

const PIECES = [
  { p: 'q', name: 'Queen' },
  { p: 'r', name: 'Rook' },
  { p: 'b', name: 'Bishop' },
  { p: 'n', name: 'Knight' },
];

export default function PromotionPicker({ color, onPick, onCancel }) {
  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/60" onClick={onCancel} role="dialog" aria-label="Choose promotion piece">
      <div className="flex gap-2 bg-surface p-3 shadow-xl" onClick={(e) => e.stopPropagation()}>
        {PIECES.map((x) => (
          <button
            key={x.p}
            onClick={() => onPick(x.p)}
            className="flex h-16 w-16 items-center justify-center bg-board-light p-1.5 hover:bg-accent"
            aria-label={`Promote to ${x.name}`}
            autoFocus={x.p === 'q'}
          >
            <PieceIcon code={`${color}${x.p.toUpperCase()}`} className="h-full w-full" />
          </button>
        ))}
      </div>
    </div>
  );
}
