// End-to-end smoke test against a running server: two real socket clients play a game,
// try to cheat, and resign. Usage: npm run smoke  (server must be running, DB seeded)
import { io } from 'socket.io-client';

const API = process.env.API_URL ?? 'http://localhost:5000';
const log = (...a) => console.log('  ', ...a);
let failures = 0;
const check = (cond, msg) => {
  console.log(cond ? '  PASS' : '  FAIL', msg);
  if (!cond) failures++;
};

async function login(login, password) {
  const r = await fetch(`${API}/api/v1/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ login, password }) });
  const j = await r.json();
  if (!j.success) throw new Error(`login failed: ${JSON.stringify(j)}`);
  return j.data;
}

const connect = (token) =>
  new Promise((res, rej) => {
    const s = io(API, { auth: { token }, transports: ['websocket'] });
    s.on('connect', () => res(s));
    s.on('connect_error', rej);
  });

const once = (s, ev, filter = () => true, ms = 8000) =>
  new Promise((res, rej) => {
    const t = setTimeout(() => rej(new Error(`timeout waiting for ${ev}`)), ms);
    const h = (p) => {
      if (!filter(p)) return;
      clearTimeout(t);
      s.off(ev, h);
      res(p);
    };
    s.on(ev, h);
  });

async function main() {
  const riya = await login('riya@demo.com', 'Riya@1234');
  const kabir = await login('kabir@demo.com', 'Kabir@1234');
  log('ratings before (blitz):', riya.user.ratings.blitz, kabir.user.ratings.blitz);
  const a = await connect(riya.token);
  const b = await connect(kabir.token);

  // Seeded ratings drift as you play; allow time for the ±100 band to widen (+50 per 10 s).
  const mA = once(a, 'match:found', () => true, 70_000);
  const mB = once(b, 'match:found', () => true, 70_000);
  a.emit('queue:join', { timeControl: '3+2', rated: true });
  b.emit('queue:join', { timeControl: '3+2', rated: true });
  const [fa, fb] = await Promise.all([mA, mB]);
  check(fa.gameId === fb.gameId, `matched into the same game ${fa.gameId}`);
  const gameId = fa.gameId;
  const W = fa.colour === 'white' ? a : b;
  const B = fa.colour === 'white' ? b : a;

  for (const s of [W, B]) {
    const st = once(s, 'game:state');
    s.emit('game:join', { gameId });
    await st;
  }

  // Cheat 1: black moves first.
  let err = once(B, 'game:error');
  B.emit('game:move', { gameId, uci: 'e7e5', moveNo: 0 });
  check((await err).code === 'NOT_YOUR_TURN', 'out-of-turn move rejected (NOT_YOUR_TURN)');

  // Cheat 2: illegal move.
  err = once(W, 'game:error');
  W.emit('game:move', { gameId, uci: 'e2e5', moveNo: 0 });
  check((await err).code === 'ILLEGAL_MOVE', 'illegal move e2e5 rejected (ILLEGAL_MOVE)');

  const moves = ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'g8f6'];
  for (let i = 0; i < moves.length; i++) {
    const s = i % 2 === 0 ? W : B;
    const ev = once(W, 'game:moved', (p) => p.moveNo === i + 1);
    s.emit('game:move', { gameId, uci: moves[i], moveNo: i });
    const m = await ev;
    if (i === moves.length - 1) check(m.san === 'Nf6' && m.clocks.w > 0, `moves broadcast with SAN + server clocks (${m.clocks.w}ms / ${m.clocks.b}ms)`);
  }

  // Cheat 3: replaying an old moveNo (double-send).
  err = once(W, 'game:error');
  W.emit('game:move', { gameId, uci: 'd2d4', moveNo: 2 });
  check((await err).code === 'STALE_MOVE', 'stale moveNo rejected (STALE_MOVE)');

  // Reconnect: drop black and rejoin, expect full state.
  const opp = once(W, 'opponent:status', (p) => p.connected === false);
  B.disconnect();
  await opp;
  check(true, 'opponent:status disconnected broadcast');
  const B2 = await connect(B === a ? riya.token : kabir.token);
  const st = once(B2, 'game:state');
  B2.emit('game:join', { gameId });
  const snap = await st;
  check(snap.moves.length === 6 && snap.yourColor === 'b', `reconnect restored ${snap.moves.length} moves, fen ${snap.fen.split(' ')[0]}`);

  // Spectator (no token) cannot move.
  const spec = io(API, { transports: ['websocket'] });
  await once(spec, 'connect');
  const sst = once(spec, 'game:state');
  spec.emit('game:join', { gameId });
  check((await sst).role === 'spectator', 'anonymous socket joins as spectator');
  err = once(spec, 'game:error');
  spec.emit('game:move', { gameId, uci: 'd2d4', moveNo: 6 });
  check((await err).code === 'UNAUTHENTICATED', 'spectator move rejected');

  // Black resigns: White wins, Elo applied.
  const over = once(W, 'game:over');
  B2.emit('game:resign', { gameId });
  const o = await over;
  check(o.reason === 'RESIGN' && o.result === '1-0', `game over ${o.result} by ${o.reason}`);
  check(o.ratingDelta && o.ratingDelta.w === -o.ratingDelta.b, `rating deltas ${JSON.stringify(o.ratingDelta)} exact ${JSON.stringify(o.ratingDeltaExact)}`);

  err = once(W, 'game:error');
  W.emit('game:move', { gameId, uci: 'd2d4', moveNo: 6 });
  check((await err).code === 'GAME_OVER', 'move after game end rejected (GAME_OVER)');

  [a, b, B2, spec].forEach((s) => s.disconnect());
  console.log(failures ? `\n${failures} check(s) FAILED` : '\nAll smoke checks passed');
  process.exit(failures ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
