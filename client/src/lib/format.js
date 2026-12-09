export function formatClock(ms) {
  const v = Math.max(0, ms ?? 0);
  if (v < 10_000) return `${Math.floor(v / 1000)}.${Math.floor((v % 1000) / 100)}`;
  const total = Math.ceil(v / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  if (m >= 60) return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const REASON_TEXT = {
  CHECKMATE: 'by checkmate',
  TIMEOUT: 'on time',
  RESIGN: 'by resignation',
  STALEMATE: 'by stalemate',
  REPETITION: 'by threefold repetition',
  FIFTY_MOVE: 'by the 50-move rule',
  INSUFFICIENT: 'by insufficient material',
  AGREEMENT: 'by agreement',
  ABANDON: 'opponent left the game',
  TIMEOUT_VS_INSUFFICIENT: 'timeout vs insufficient material',
  ABORTED: 'game aborted',
};

export function resultHeadline(result, myColor) {
  if (!result) return 'Game aborted';
  if (result === '1/2-1/2') return 'Draw';
  const whiteWon = result === '1-0';
  if (!myColor) return whiteWon ? 'White wins' : 'Black wins';
  return (whiteWon && myColor === 'w') || (!whiteWon && myColor === 'b') ? 'You won!' : 'You lost';
}

export const formatEvalCp = (e) => {
  if (!e) return '0.0';
  if (typeof e.mate === 'number') return `${e.mate > 0 ? '' : '-'}M${Math.abs(e.mate)}`;
  if (Math.abs(e.cp ?? 0) >= 10000) return e.cp > 0 ? '1-0' : '0-1';
  const p = (e.cp ?? 0) / 100;
  return `${p > 0 ? '+' : ''}${p.toFixed(1)}`;
};

export const signed = (n) => (n > 0 ? `+${n}` : `${n}`);

export const timeAgo = (d) => {
  const s = Math.floor((Date.now() - new Date(d).getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
};
