// Move classification + accuracy from engine evals (PS02 §12).
// evals[i] is the evaluation of the position after i plies, from White's point of view.

const CP_CAP = 1000;

/** Converts an eval {cp?, mate?} (White POV) to a capped centipawn number. */
export function evalToCp(e) {
  if (!e) return 0;
  if (typeof e.mate === 'number' && e.mate !== 0) return e.mate > 0 ? CP_CAP : -CP_CAP;
  if (typeof e.mate === 'number' && e.mate === 0) return 0;
  return Math.max(-CP_CAP, Math.min(CP_CAP, e.cp ?? 0));
}

/** Win probability (0..100) for the side the cp is relative to (Lichess formula). */
export function winPct(cp) {
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
}

export function classifyLoss(lossPawns, playedBest) {
  if (playedBest || lossPawns <= 0.05) return 'Best';
  if (lossPawns <= 0.2) return 'Excellent';
  if (lossPawns <= 0.5) return 'Good';
  if (lossPawns <= 1.0) return 'Inaccuracy';
  if (lossPawns <= 2.0) return 'Mistake';
  return 'Blunder';
}

export function moveAccuracy(winBefore, winAfter) {
  const acc = 103.1668 * Math.exp(-0.04354 * Math.max(0, winBefore - winAfter)) - 3.1669;
  return Math.max(0, Math.min(100, acc));
}

/**
 * @param {Array<{cp?:number, mate?:number, bestUci?:string}>} evals length = plies + 1
 * @param {string[]} playedUci length = plies
 */
export function analyseEvals(evals, playedUci, firstMover = 'w') {
  const classifications = [];
  const lossPawns = [];
  const accs = [];
  const perSide = { w: [], b: [] };

  for (let i = 0; i < playedUci.length; i++) {
    const mover = (i % 2 === 0) === (firstMover === 'w') ? 'w' : 'b';
    const sign = mover === 'w' ? 1 : -1;
    const before = sign * evalToCp(evals[i]);
    const after = sign * evalToCp(evals[i + 1]);
    const loss = Math.max(0, (before - after) / 100);
    const playedBest = evals[i]?.bestUci && evals[i].bestUci === playedUci[i];
    const cls = classifyLoss(loss, playedBest);
    const acc = playedBest ? 100 : moveAccuracy(winPct(before), winPct(after));
    classifications.push(cls);
    lossPawns.push(Math.round(loss * 100) / 100);
    accs.push(Math.round(acc * 10) / 10);
    perSide[mover].push(acc);
  }

  const accuracy = gameAccuracy(evals.slice(0, playedUci.length + 1), perSide, firstMover);
  return { classifications, lossPawns, moveAccuracy: accs, accuracy };
}

const stdDev = (xs) => {
  const m = xs.reduce((a, b) => a + b, 0) / xs.length;
  return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length);
};

/**
 * Game accuracy per side, aggregated the way Lichess does it (the per-move formula is the PS02 one):
 * the average of a volatility-weighted mean and a harmonic mean of the move accuracies. The
 * harmonic mean makes a few blunders count properly; the weights make critical moments (where the
 * win chances swing) matter more than moves in quiet or already-decided positions.
 */
export function gameAccuracy(evals, perSide, firstMover = 'w') {
  const wins = evals.map((e) => winPct(evalToCp(e))); // White POV, one per position
  const n = wins.length;
  const windowSize = Math.max(2, Math.min(8, Math.floor(n / 10)));
  const weights = [];
  for (let i = 0; i < n - 1; i++) {
    const start = Math.max(0, Math.min(i, n - windowSize));
    const w = stdDev(wins.slice(start, start + windowSize));
    weights.push(Math.max(0.5, Math.min(12, w)));
  }
  const out = {};
  for (const side of ['w', 'b']) {
    const accs = perSide[side];
    if (!accs.length) {
      out[side] = null;
      continue;
    }
    // Move j of this side is ply index 2j (or 2j+1) depending on who moved first.
    const offset = (side === 'w') === (firstMover === 'w') ? 0 : 1;
    let ws = 0;
    let wsum = 0;
    accs.forEach((a, j) => {
      const w = weights[offset + 2 * j] ?? 1;
      ws += a * w;
      wsum += w;
    });
    const weighted = ws / wsum;
    const harmonic = accs.length / accs.reduce((s, a) => s + 1 / Math.max(1, a), 0);
    out[side] = Math.round(((weighted + harmonic) / 2) * 10) / 10;
  }
  return out;
}
