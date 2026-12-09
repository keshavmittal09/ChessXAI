import { useMemo, useState } from 'react';
import { Chessboard } from 'react-chessboard';
import { Chess } from 'chess.js';
import PromotionPicker from './PromotionPicker';
import { PIECE_CODES, pieceSrc } from './PieceIcon';
import KingDust from './KingDust';

const LIGHT = '#dfe6d8';
const DARK = '#5e8478';
// Merida pieces rendered as images: crisp at any size and identical everywhere in the app.
// `hidden` is the square of a king that has turned to dust (checkmate), drawn by KingDust instead.
const piecesFor = (hidden) =>
  Object.fromEntries(
    PIECE_CODES.map((code) => [
      code,
      (props) => (
        <img
          src={pieceSrc(code)}
          alt=""
          draggable={false}
          style={{ width: '100%', height: '100%', display: 'block', ...props?.svgStyle, ...(hidden && props?.square === hidden && code[1] === 'K' ? { visibility: 'hidden' } : null) }}
        />
      ),
    ]),
  );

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

  const mated = chess.isCheckmate() ? kingSquare(chess, chess.turn()) : null;
  const [dustFen, setDustFen] = useState(null);
  const hiddenKing = mated && dustFen === fen ? mated : null;
  const pieces = useMemo(() => piecesFor(hiddenKing), [hiddenKing]);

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

  // Each square gets ONE `background` (layers composed) so React never mixes shorthand/longhand.
  const layers = {};
  const add = (sq, layer) => (layers[sq] ??= []).push(layer);
  const tint = (c) => `linear-gradient(${c}, ${c})`;
  if (lastMove) {
    add(lastMove.from, tint('rgba(245,165,36,0.35)'));
    add(lastMove.to, tint('rgba(245,165,36,0.45)'));
  }
  if (chess.inCheck()) {
    const k = kingSquare(chess, chess.turn());
    if (k) add(k, 'radial-gradient(circle, rgba(229,72,77,0.95) 0%, rgba(229,72,77,0.5) 45%, transparent 75%)');
  }
  if (selected) add(selected, tint('rgba(245,165,36,0.55)'));
  for (const m of targets) {
    add(m.to, m.captured ? 'radial-gradient(circle, transparent 58%, rgba(0,0,0,0.28) 60%)' : 'radial-gradient(circle, rgba(0,0,0,0.25) 22%, transparent 24%)');
  }
  const squareStyles = Object.fromEntries(Object.entries(layers).map(([sq, l]) => [sq, { background: [...l].reverse().join(', ') }]));

  return (
    <div className="realm-board relative aspect-square w-full min-w-[280px] select-none">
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
          pieces,
          lightSquareStyle: { backgroundColor: LIGHT },
          darkSquareStyle: { backgroundColor: DARK },
          boardStyle: { overflow: 'hidden' },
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
      {mated && <KingDust key={fen} square={mated} color={chess.turn()} orientation={orientation} onHide={() => setDustFen(fen)} />}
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
