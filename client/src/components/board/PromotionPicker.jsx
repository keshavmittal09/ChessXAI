const PIECES = [
  { p: 'q', name: 'Queen', w: '♕', b: '♛' },
  { p: 'r', name: 'Rook', w: '♖', b: '♜' },
  { p: 'b', name: 'Bishop', w: '♗', b: '♝' },
  { p: 'n', name: 'Knight', w: '♘', b: '♞' },
];

export default function PromotionPicker({ color, onPick, onCancel }) {
  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/60" onClick={onCancel} role="dialog" aria-label="Choose promotion piece">
      <div className="flex gap-2 rounded-lg bg-surface p-3 shadow-xl" onClick={(e) => e.stopPropagation()}>
        {PIECES.map((x) => (
          <button
            key={x.p}
            onClick={() => onPick(x.p)}
            className="flex h-16 w-16 items-center justify-center rounded-md bg-board-light text-5xl text-black hover:bg-accent"
            aria-label={`Promote to ${x.name}`}
            autoFocus={x.p === 'q'}
          >
            {x[color]}
          </button>
        ))}
      </div>
    </div>
  );
}
