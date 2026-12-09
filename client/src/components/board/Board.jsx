import { useMemo, useState } from 'react';
import { Chessboard } from 'react-chessboard';
import { Chess } from 'chess.js';
import PromotionPicker from './PromotionPicker';

const LIGHT = '#EEEED2';
const DARK = '#769656';

function kingSquare(chess, color) {
  for (const row of chess.board()) for (const sq of row) if (sq && sq.type === 'k' && sq.color === color) return sq.square;
  return null;
}

/**
 * Reusable board. `movable` = colour the user may move ('w' | 'b' | null).
 * onMove(from, to, promotion?) returns true if the move was accepted locally.
 */
export default function Board({ fen, orientation = 'white', movable = null, onMove, lastMove, arrows = [], id = 'board' }) {
  const chess = useMemo(() => {
    try {
      return new Chess(fen);
    } catch {
      return new Chess();
    }
  }, [fen]);
  const [selected, setSelected] = useState(null);
  const [promo, setPromo] = useState(null);
  const [prevFen, setPrevFen] = useState(fen);
  if (prevFen !== fen) {
    setPrevFen(fen);
    setSelected(null);
    setPromo(null);
  }

  const canMoveNow = movable && chess.turn() === movable && !chess.isGameOver();
  const targets = useMemo(
    () => (selected ? chess.moves({ square: selected, verbose: true }) : []),
    [chess, selected],
  );

  function attempt(from, to) {
    if (!canMoveNow) return false;
    const legal = chess.moves({ square: from, verbose: true }).filter((m) => m.to === to);
    if (!legal.length) return false;
    if (legal.some((m) => m.promotion)) {
      setPromo({ from, to });
      return false;
    }
    setSelected(null);
    return onMove?.(from, to) ?? false;
  }

  const squareStyles = {};
  if (lastMove) {
    squareStyles[lastMove.from] = { background: 'rgba(245,165,36,0.35)' };
    squareStyles[lastMove.to] = { background: 'rgba(245,165,36,0.45)' };
  }
  if (chess.inCheck()) {
    const k = kingSquare(chess, chess.turn());
    if (k) squareStyles[k] = { background: 'radial-gradient(circle, rgba(229,72,77,0.95) 0%, rgba(229,72,77,0.5) 45%, transparent 75%)' };
  }
  if (selected) squareStyles[selected] = { ...squareStyles[selected], background: 'rgba(245,165,36,0.55)' };
  for (const m of targets) {
    squareStyles[m.to] = {
      ...squareStyles[m.to],
      backgroundImage: m.captured
        ? 'radial-gradient(circle, transparent 58%, rgba(0,0,0,0.28) 60%)'
        : 'radial-gradient(circle, rgba(0,0,0,0.25) 22%, transparent 24%)',
    };
  }

  return (
    <div className="relative aspect-square w-full min-w-[300px] select-none">
      <Chessboard
        options={{
          id,
          position: fen,
          boardOrientation: orientation,
          animationDurationInMs: 150,
          showAnimations: true,
          allowDrawingArrows: true,
          arrows,
          squareStyles,
          lightSquareStyle: { backgroundColor: LIGHT },
          darkSquareStyle: { backgroundColor: DARK },
          boardStyle: { borderRadius: 6, overflow: 'hidden', boxShadow: '0 8px 30px rgba(0,0,0,0.45)' },
          allowDragging: Boolean(canMoveNow),
          canDragPiece: ({ piece }) => Boolean(canMoveNow) && piece?.pieceType?.[0] === movable,
          onPieceDrop: ({ sourceSquare, targetSquare }) => (targetSquare ? attempt(sourceSquare, targetSquare) : false),
          onPieceDrag: ({ square }) => canMoveNow && setSelected(square),
          onSquareClick: ({ square, piece }) => {
            if (!canMoveNow) return;
            if (selected && targets.some((m) => m.to === square)) {
              attempt(selected, square);
              return;
            }
            if (piece && piece.pieceType[0] === movable) setSelected(square === selected ? null : square);
            else setSelected(null);
          },
        }}
      />
      {promo && (
        <PromotionPicker
          color={movable}
          onCancel={() => setPromo(null)}
          onPick={(p) => {
            const { from, to } = promo;
            setPromo(null);
            setSelected(null);
            onMove?.(from, to, p);
          }}
        />
      )}
    </div>
  );
}
