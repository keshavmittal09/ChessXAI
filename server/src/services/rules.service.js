import { Chess } from 'chess.js';

/** Detects every automatic game end from a chess.js instance with full history. */
export function detectEnd(chess) {
  if (chess.isCheckmate()) return { result: chess.turn() === 'w' ? '0-1' : '1-0', reason: 'CHECKMATE' };
  if (chess.isStalemate()) return { result: '1/2-1/2', reason: 'STALEMATE' };
  if (chess.isInsufficientMaterial()) return { result: '1/2-1/2', reason: 'INSUFFICIENT' };
  if (chess.isThreefoldRepetition()) return { result: '1/2-1/2', reason: 'REPETITION' };
  // chess.js isDraw() covers the 50-move rule once halfmove clock reaches 100.
  if (chess.isDraw()) return { result: '1/2-1/2', reason: 'FIFTY_MOVE' };
  return null;
}

/**
 * Can `color` still deliver mate with its own material? Used for timeout-vs-insufficient:
 * if the player with time left cannot mate (lone king, K+B, K+N), a flag is a draw.
 */
export function canMate(fen, color) {
  const board = new Chess(fen).board().flat().filter(Boolean);
  const own = board.filter((p) => p.color === color && p.type !== 'k');
  if (own.length === 0) return false;
  if (own.some((p) => ['q', 'r', 'p'].includes(p.type))) return true;
  // Only minors: a single bishop or knight cannot force mate.
  return own.length >= 2;
}

/** Result when `flagged` runs out of time. */
export function timeoutResult(fen, flagged) {
  const winner = flagged === 'w' ? 'b' : 'w';
  if (!canMate(fen, winner)) return { result: '1/2-1/2', reason: 'TIMEOUT_VS_INSUFFICIENT' };
  return { result: winner === 'w' ? '1-0' : '0-1', reason: 'TIMEOUT' };
}

/** Rebuilds a chess.js instance (with repetition history) from stored UCI moves. */
export function replay(initialFen, moves) {
  const chess = new Chess(initialFen);
  for (const m of moves) chess.move(uciToMove(m.uci));
  return chess;
}

export function uciToMove(uci) {
  return { from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci.length > 4 ? uci[4] : undefined };
}

export const UCI_RE = /^[a-h][1-8][a-h][1-8][qrbn]?$/;
