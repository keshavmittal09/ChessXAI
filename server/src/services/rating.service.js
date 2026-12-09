// Elo rating (PS02 §12). K is flat (ELO_K, default 32) to match the worked example.

/** Expected score of A against B. */
export function expectedScore(ra, rb) {
  return 1 / (1 + 10 ** ((rb - ra) / 400));
}

/**
 * @param {number} rw White rating before
 * @param {number} rb Black rating before
 * @param {number} scoreW 1 | 0.5 | 0 from White's point of view
 * @returns {{ w: {before, after, delta, exact}, b: {...} }}
 */
export function computeElo(rw, rb, scoreW, k = 32) {
  const expW = expectedScore(rw, rb);
  const expB = 1 - expW;
  const exactW = k * (scoreW - expW);
  const exactB = k * (1 - scoreW - expB);
  const afterW = Math.round(rw + exactW);
  const afterB = Math.round(rb + exactB);
  return {
    expected: { w: expW, b: expB },
    w: { before: rw, after: afterW, delta: afterW - rw, exact: round2(exactW) },
    b: { before: rb, after: afterB, delta: afterB - rb, exact: round2(exactB) },
  };
}

export function scoreFromResult(result) {
  if (result === '1-0') return 1;
  if (result === '0-1') return 0;
  return 0.5;
}

const round2 = (n) => Math.round(n * 100) / 100;
