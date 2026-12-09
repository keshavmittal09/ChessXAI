// Captured pieces + material balance from a FEN (shown on the player bars).
const START = { p: 8, n: 2, b: 2, r: 2, q: 1 };
const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9 };
const GLYPH = { w: { p: '♙', n: '♘', b: '♗', r: '♖', q: '♕' }, b: { p: '♟', n: '♞', b: '♝', r: '♜', q: '♛' } };

/** @returns {{ w: string, b: string, diff: number }} pieces each side has captured; diff > 0 = White ahead */
export function material(fen) {
  const board = (fen ?? '').split(' ')[0] ?? '';
  const count = { w: { p: 0, n: 0, b: 0, r: 0, q: 0 }, b: { p: 0, n: 0, b: 0, r: 0, q: 0 } };
  for (const ch of board) {
    const t = ch.toLowerCase();
    if (!(t in START)) continue;
    count[ch === t ? 'b' : 'w'][t]++;
  }
  const taken = (victim) =>
    ['q', 'r', 'b', 'n', 'p']
      .map((t) => GLYPH[victim][t].repeat(Math.max(0, START[t] - count[victim][t])))
      .join('');
  const score = (c) => Object.entries(count[c]).reduce((s, [t, n]) => s + VALUE[t] * n, 0);
  return { w: taken('b'), b: taken('w'), diff: score('w') - score('b') };
}

/** Text for a player bar: captured glyphs plus "+N" when ahead. */
export function capturedLabel(fen, color) {
  const m = material(fen);
  const lead = color === 'w' ? m.diff : -m.diff;
  const pieces = m[color];
  return pieces || lead > 0 ? `${pieces}${lead > 0 ? ` +${lead}` : ''}` : null;
}
