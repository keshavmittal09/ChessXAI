import { describe, it, expect } from 'vitest';
import { Chess } from 'chess.js';
import { detectEnd, timeoutResult, canMate } from '../src/services/rules.service.js';
import { isGrounded } from '../src/services/coach.service.js';

describe('end detection', () => {
  it('checkmate', () => {
    const c = new Chess();
    ['f3', 'e5', 'g4', 'Qh4#'].forEach((m) => c.move(m));
    expect(detectEnd(c)).toEqual({ result: '0-1', reason: 'CHECKMATE' });
  });
  it('stalemate', () => {
    expect(detectEnd(new Chess('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1'))).toEqual({ result: '1/2-1/2', reason: 'STALEMATE' });
  });
  it('threefold repetition', () => {
    const c = new Chess();
    ['Nf3', 'Nf6', 'Ng1', 'Ng8', 'Nf3', 'Nf6', 'Ng1', 'Ng8'].forEach((m) => c.move(m));
    expect(detectEnd(c)?.reason).toBe('REPETITION');
  });
  it('timeout vs lone king is a draw', () => {
    const fen = '8/8/8/8/8/8/k7/6QK w - - 0 1';
    expect(canMate(fen, 'b')).toBe(false);
    expect(timeoutResult(fen, 'w')).toEqual({ result: '1/2-1/2', reason: 'TIMEOUT_VS_INSUFFICIENT' });
    expect(timeoutResult(fen, 'b')).toEqual({ result: '1-0', reason: 'TIMEOUT' });
  });
});

describe('coach grounding guard', () => {
  it('rejects text that mentions moves outside the engine line', () => {
    expect(isGrounded('Qd4 hangs the queen; Rd1 was better.', ['Qd4', 'Rd1', 'Rxd4'])).toBe(true);
    expect(isGrounded('Instead play Nf5 to attack.', ['Qd4', 'Rd1'])).toBe(false);
  });
});
