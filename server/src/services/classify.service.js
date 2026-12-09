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

  const mean = (a) => (a.length ? Math.round((a.reduce((s, x) => s + x, 0) / a.length) * 10) / 10 : null);
  return { classifications, lossPawns, moveAccuracy: accs, accuracy: { w: mean(perSide.w), b: mean(perSide.b) } };
}
