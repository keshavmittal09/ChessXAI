// A few nods to the film the app is named after, placed where the moment fits.

/** The line shown under a finished game, from the viewer's side of the board. */
export function endgameQuote(over, myColor) {
  if (!over || over.status === 'ABORTED') return null;
  const { result, reason } = over;
  if (result === '1/2-1/2') return 'Perfectly balanced, as all things should be.';
  if (!myColor) return reason === 'CHECKMATE' ? 'I am inevitable.' : null;
  const won = (result === '1-0') === (myColor === 'w');
  if (won) return reason === 'CHECKMATE' ? 'I am inevitable.' : 'Whatever it takes.';
  if (reason === 'CHECKMATE') return "I don't feel so good…";
  if (reason === 'TIMEOUT') return 'Reality is often disappointing.';
  return 'Part of the journey is the end.';
}
