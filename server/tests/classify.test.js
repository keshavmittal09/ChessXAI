import { describe, it, expect } from 'vitest';
import { classifyLoss, analyseEvals, winPct, moveAccuracy } from '../src/services/classify.service.js';

describe('move classification thresholds (PS02 §12)', () => {
  it.each([
    [0.05, 'Best'],
    [0.2, 'Excellent'],
    [0.5, 'Good'],
    [1.0, 'Inaccuracy'],
    [2.0, 'Mistake'],
    [2.01, 'Blunder'],
  ])('loss %s -> %s', (loss, cls) => expect(classifyLoss(loss, false)).toBe(cls));

  it('playing the engine move is always Best', () => expect(classifyLoss(3, true)).toBe('Best'));
});

describe('accuracy', () => {
  it('winPct is 50 at equality', () => expect(winPct(0)).toBeCloseTo(50, 5));
  it('no loss = 100% accuracy', () => expect(moveAccuracy(60, 60)).toBeCloseTo(100, 0));

  it('flags a queen blunder from the mover point of view', () => {
    // White plays a fine move, Black then drops ~9 pawns.
    const evals = [{ cp: 20, bestUci: 'e2e4' }, { cp: 30, bestUci: 'e7e5' }, { cp: 900 }];
    const r = analyseEvals(evals, ['e2e4', 'd8h4']);
    expect(r.classifications).toEqual(['Best', 'Blunder']);
    expect(r.lossPawns[1]).toBeCloseTo(8.7, 1);
    expect(r.accuracy.w).toBe(100);
    expect(r.accuracy.b).toBeLessThan(20);
  });

  it('treats mate scores as capped evaluations', () => {
    const evals = [{ cp: 0, bestUci: 'a2a3' }, { mate: -2 }];
    expect(analyseEvals(evals, ['f2f3']).classifications[0]).toBe('Blunder');
  });
});
