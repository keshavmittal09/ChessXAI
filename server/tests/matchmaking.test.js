import { describe, it, expect, beforeEach } from 'vitest';
import * as mm from '../src/services/matchmaking.service.js';

const join = (id, rating, t, tc = '3+2') =>
  mm.join({ userId: id, username: id, ratings: { bullet: rating, blitz: rating, rapid: rating }, timeControl: tc, rated: true }, t);

describe('matchmaking with widening bands', () => {
  beforeEach(() => mm._reset());

  it('matches Riya 1200 and Kabir 1260 immediately (gap 60 <= 100)', () => {
    join('riya', 1200, 0);
    join('kabir', 1260, 0);
    expect(mm.findMatches(1000)).toHaveLength(1);
  });

  it('band widens by 50 every 10 s and caps at 400', () => {
    const e = join('a', 1500, 0);
    expect(mm.bandFor(e, 9_999)).toBe(100);
    expect(mm.bandFor(e, 10_000)).toBe(150);
    expect(mm.bandFor(e, 60_000)).toBe(400);
    expect(mm.bandFor(e, 600_000)).toBe(400);
  });

  it('a 250-point gap only matches once both bands are wide enough', () => {
    join('a', 1500, 0);
    join('b', 1750, 0);
    expect(mm.findMatches(5_000)).toHaveLength(0);
    expect(mm.findMatches(30_000)).toHaveLength(1);
  });

  it('never matches different time controls', () => {
    join('a', 1500, 0, '1+0');
    join('b', 1500, 0, '10+0');
    expect(mm.findMatches(120_000)).toHaveLength(0);
  });

  it('suggests AI after 60 s alone', () => {
    join('a', 1500, 0);
    expect(mm.status('a', 61_000).suggestAI).toBe(true);
  });
});
