import { describe, it, expect } from 'vitest';
import { clockAfterMove, clocksAt, nextDeadline, isClockRunning } from '../src/services/clock.service.js';

const base = (over = {}) => ({
  status: 'ACTIVE',
  turn: 'w',
  moves: [{}, {}],
  timeControl: { baseMs: 180000, incMs: 2000 },
  clocks: { wMs: 60000, bMs: 50000, lastMoveAt: new Date(1_000_000) },
  ...over,
});

describe('server clocks', () => {
  it('deducts elapsed time and adds increment', () => {
    const { clocks, flagged } = clockAfterMove(base(), 'w', 1_000_000 + 5000);
    expect(flagged).toBe(false);
    expect(clocks.wMs).toBe(60000 - 5000 + 2000);
    expect(clocks.bMs).toBe(50000);
    expect(clocks.lastMoveAt.getTime()).toBe(1_005_000);
  });

  it('flags when elapsed exceeds remaining (no increment awarded)', () => {
    const { clocks, flagged } = clockAfterMove(base(), 'w', 1_000_000 + 60001);
    expect(flagged).toBe(true);
    expect(clocks.wMs).toBe(0);
  });

  it('does not run before both sides have moved', () => {
    const g = base({ moves: [{}] , turn: 'b'});
    expect(isClockRunning(g)).toBe(false);
    expect(clockAfterMove(g, 'b', 1_000_000 + 9000).clocks.bMs).toBe(50000);
  });

  it('computes live remaining time from timestamps only', () => {
    expect(clocksAt(base(), 1_000_000 + 1500)).toEqual({ w: 58500, b: 50000 });
  });

  it('deadline: abort window before move 2, flag-fall after', () => {
    expect(nextDeadline(base({ moves: [] }), 20000)).toEqual({ at: 1_020_000, kind: 'ABORT' });
    expect(nextDeadline(base(), 20000)).toEqual({ at: 1_060_000, kind: 'TIMEOUT' });
    expect(nextDeadline(base({ status: 'FINISHED' }), 20000)).toBeNull();
  });
});
