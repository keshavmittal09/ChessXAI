import { describe, it, expect } from 'vitest';
import { computeElo, expectedScore } from '../src/services/rating.service.js';

describe('Elo (PS02 §6 worked example)', () => {
  it('Riya 1200 beats Kabir 1260 with K=32 -> 1219 / 1241', () => {
    expect(expectedScore(1200, 1260)).toBeCloseTo(0.4145, 4);
    const r = computeElo(1200, 1260, 1, 32);
    expect(r.w.after).toBe(1219);
    expect(r.b.after).toBe(1241);
    expect(r.w.delta).toBe(19);
    expect(r.b.delta).toBe(-19);
    expect(r.w.exact).toBeCloseTo(18.74, 2);
    expect(r.b.exact).toBeCloseTo(-18.74, 2);
  });

  it('draw between equals changes nothing', () => {
    const r = computeElo(1500, 1500, 0.5, 32);
    expect(r.w.delta).toBe(0);
    expect(r.b.delta).toBe(0);
  });

  it('exact deltas are symmetric', () => {
    const r = computeElo(1720, 1405, 0, 32);
    expect(r.w.exact + r.b.exact).toBeCloseTo(0, 5);
  });
});
