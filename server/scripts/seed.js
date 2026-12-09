// Seeds realistic demo data: users across rating ranges, 25+ finished games with full move
// lists + PGN, rating history built by applying real Elo updates in order, reports and a
// flagged account so every page has content. Usage: npm run seed  (wipes the demo DB!)
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { Chess } from 'chess.js';
import { connectDb } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { User, Game, RatingHistory, Report, Analysis, Challenge, Chat } from '../src/models/index.js';
import { computeElo, scoreFromResult } from '../src/services/rating.service.js';
import { detectEnd } from '../src/services/rules.service.js';
import { buildPgn } from '../src/services/game.service.js';
import { parseTimeControl } from '../src/utils/timeControl.js';

// Deterministic RNG so every machine gets the same demo data.
let seed = 20261209;
const rand = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const pick = (arr) => arr[Math.floor(rand() * arr.length)];

const USERS = [
  { username: 'admin', email: 'admin@demo.com', password: 'Admin@123', role: 'ADMIN', ratings: { bullet: 1500, blitz: 1500, rapid: 1500 } },
  { username: 'riya', email: 'riya@demo.com', password: 'Riya@1234', ratings: { bullet: 1180, blitz: 1200, rapid: 1220 } },
  { username: 'kabir', email: 'kabir@demo.com', password: 'Kabir@1234', ratings: { bullet: 1300, blitz: 1260, rapid: 1240 } },
  { username: 'arjun', email: 'arjun@demo.com', password: 'Arjun@1234', ratings: { bullet: 1540, blitz: 1550, rapid: 1580 } },
  { username: 'meera', email: 'meera@demo.com', password: 'Meera@1234', ratings: { bullet: 1790, blitz: 1820, rapid: 1850 } },
  { username: 'dev', email: 'dev@demo.com', password: 'Dev@12345', ratings: { bullet: 960, blitz: 980, rapid: 1010 } },
  { username: 'sana', email: 'sana@demo.com', password: 'Sana@1234', ratings: { bullet: 1390, blitz: 1405, rapid: 1430 } },
  { username: 'vikram', email: 'vikram@demo.com', password: 'Vikram@123', ratings: { bullet: 2010, blitz: 1985, rapid: 2040 } },
];

// Classic, public-domain games (all legal; verified by chess.js below).
const FAMOUS = [
  { san: 'e4 e5 Nf3 d6 d4 Bg4 dxe5 Bxf3 Qxf3 dxe5 Bc4 Nf6 Qb3 Qe7 Nc3 c6 Bg5 b5 Nxb5 cxb5 Bxb5+ Nbd7 O-O-O Rd8 Rxd7 Rxd7 Rd1 Qe6 Bxd7+ Nxd7 Qb8+ Nxb8 Rd8#' },
  { san: 'e4 e5 Nf3 d6 Bc4 Bg4 Nc3 g6 Nxe5 Bxd1 Bxf7+ Ke7 Nd5#' },
  { san: 'e4 e5 Bc4 Nc6 Qh5 Nf6 Qxf7#' },
  { san: 'f3 e5 g4 Qh4#' },
  { san: 'e4 e5 Nf3 Nc6 Bc4 Nd4 Nxe5 Qg5 Nxf7 Qxg2 Rf1 Qxe4+ Be2 Nf3#' },
  { san: 'd4 Nf6 Bg5 e6 e4 h6 Bxf6 Qxf6 Nf3 d6 Nc3 g5 Bb5+ c6 Ba4 a5 O-O b5 Bb3 Bb7 a4 b4 Ne2 Qg7' },
];

const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

/** Plays a plausible game: prefers mates, good captures and checks, else random. */
function playOut(maxPlies) {
  const chess = new Chess();
  for (let i = 0; i < maxPlies; i++) {
    const moves = chess.moves({ verbose: true });
    if (!moves.length) break;
    const scored = moves.map((m) => {
      let s = rand();
      if (m.san.includes('#')) s += 100;
      if (m.captured) s += VALUE[m.captured] - (rand() < 0.7 ? VALUE[m.piece] * 0.3 : 0) + 1;
      if (m.san.includes('+')) s += 0.6;
      if (i < 8 && ['e4', 'd4', 'Nf3', 'c4', 'e5', 'd5', 'Nf6', 'c5', 'Nc6', 'e6'].includes(m.san)) s += 2;
      return { m, s };
    });
    scored.sort((a, b) => b.s - a.s);
    chess.move(rand() < 0.85 ? scored[0].m : pick(moves));
    if (chess.isGameOver()) break;
  }
  return chess;
}

function material(chess, color) {
  return chess
    .board()
    .flat()
    .filter((p) => p && p.color === color)
    .reduce((s, p) => s + VALUE[p.type], 0);
}

function finishResult(chess) {
  const end = detectEnd(chess);
  if (end) return end;
  const diff = material(chess, 'w') - material(chess, 'b');
  if (Math.abs(diff) >= 2) return { result: diff > 0 ? '1-0' : '0-1', reason: rand() < 0.75 ? 'RESIGN' : 'TIMEOUT' };
  return rand() < 0.5 ? { result: '1/2-1/2', reason: 'AGREEMENT' } : { result: pick(['1-0', '0-1']), reason: 'TIMEOUT' };
}

function fromSan(sanList) {
  const chess = new Chess();
  for (const san of sanList.split(' ')) chess.move(san);
  return chess;
}

function toMoves(chess, start, tc) {
  const replay = new Chess();
  let t = start.getTime();
  const left = { w: tc.baseMs, b: tc.baseMs };
  return chess.history({ verbose: true }).map((m, i) => {
    replay.move(m);
    const spent = Math.round((1 + rand() * (tc.baseMs > 200000 ? 18 : 6)) * 1000);
    t += spent;
    if (i >= 2) left[m.color] = Math.max(1500, left[m.color] - spent + tc.incMs);
    return { san: m.san, uci: m.from + m.to + (m.promotion ?? ''), fen: replay.fen(), by: m.color, timeLeftMs: left[m.color], at: new Date(t) };
  });
}

async function main() {
  await connectDb();
  console.log('[seed] clearing collections');
  await Promise.all([User, Game, RatingHistory, Report, Analysis, Challenge, Chat].map((M) => M.deleteMany({})));

  const users = {};
  for (const u of USERS) {
    users[u.username] = await User.create({
      username: u.username,
      email: u.email,
      passwordHash: await bcrypt.hash(u.password, 10),
      role: u.role ?? 'PLAYER',
      ratings: { ...u.ratings },
    });
  }
  const players = Object.values(users).filter((u) => u.role === 'PLAYER');

  // Riya and Kabir keep blitz at exactly 1200/1260 for the PS02 walkthrough demo,
  // so their seeded games are bullet/rapid only.
  const walkthrough = new Set(['riya', 'kabir']);
  const now = Date.now();
  const specs = [];
  FAMOUS.forEach((f, i) => specs.push({ chess: fromSan(f.san), tc: pick(['5+0', '10+0', '3+2']) , famous: i }));
  for (let i = 0; i < 22; i++) specs.push({ chess: playOut(40 + Math.floor(rand() * 80)), tc: pick(['1+0', '3+2', '5+0', '10+0']) });

  let n = 0;
  for (const [i, spec] of specs.entries()) {
    let white = pick(players);
    let black = pick(players.filter((p) => p !== white));
    let tc = parseTimeControl(spec.tc);
    if (i === 6) {
      white = users.riya;
      black = users.kabir;
      tc = parseTimeControl('10+0');
    }
    if (tc.category === 'blitz' && (walkthrough.has(white.username) || walkthrough.has(black.username))) {
      tc = parseTimeControl(rand() < 0.5 ? '1+0' : '10+0');
    }
    const start = new Date(now - (specs.length - i) * 26 * 3600 * 1000 - Math.floor(rand() * 3600 * 1000));
    const moves = toMoves(spec.chess, start, tc);
    const { result, reason } = finishResult(spec.chess);
    const cat = tc.category;
    const elo = computeElo(white.ratings[cat], black.ratings[cat], scoreFromResult(result), env.eloK);
    const end = new Date(moves.at(-1)?.at ?? start);

    const game = new Game({
      white: white._id,
      black: black._id,
      timeControl: tc,
      rated: true,
      mode: i % 5 === 4 ? 'CHALLENGE' : 'MATCHMAKING',
      status: 'FINISHED',
      moves,
      fen: spec.chess.fen(),
      turn: spec.chess.turn(),
      clocks: { wMs: moves.filter((m) => m.by === 'w').at(-1)?.timeLeftMs ?? tc.baseMs, bMs: moves.filter((m) => m.by === 'b').at(-1)?.timeLeftMs ?? tc.baseMs, lastMoveAt: end },
      result,
      endReason: reason,
      ratingBefore: { w: elo.w.before, b: elo.b.before },
      ratingDelta: { w: elo.w.delta, b: elo.b.delta },
      ratingDeltaExact: { w: elo.w.exact, b: elo.b.exact },
      startedAt: start,
      endedAt: end,
      createdAt: start,
    });
    game.pgn = buildPgn({ ...game.toObject(), white, black }, result, reason);
    await game.save();

    for (const [color, u] of [
      ['w', white],
      ['b', black],
    ]) {
      u.ratings[cat] = elo[color].after;
      u.gamesPlayed[cat] += 1;
      const key = result === '1/2-1/2' ? 'draws' : (result === '1-0') === (color === 'w') ? 'wins' : 'losses';
      u.stats[cat][key] += 1;
      await RatingHistory.create({ userId: u._id, category: cat, rating: elo[color].after, gameId: game._id, at: end });
    }
    if (i === 6) {
      await Chat.create({
        gameId: game._id,
        messages: [
          { userId: white._id, username: white.username, text: 'Good luck!', at: start },
          { userId: black._id, username: black.username, text: 'You too, have fun', at: start },
        ],
      });
    }
    n++;
  }

  // A few AI games so "vs AI" records aren't empty.
  for (const [i, uname] of ['riya', 'dev', 'sana', 'arjun'].entries()) {
    const u = users[uname];
    const chess = playOut(30 + i * 10);
    const { result, reason } = finishResult(chess);
    const tc = parseTimeControl('10+0');
    const start = new Date(now - (i + 1) * 9 * 3600 * 1000);
    const moves = toMoves(chess, start, tc);
    await Game.create({
      white: u._id,
      black: null,
      aiColor: 'b',
      aiLevel: 2 + i,
      timeControl: tc,
      rated: false,
      mode: 'AI',
      status: 'FINISHED',
      moves,
      fen: chess.fen(),
      turn: chess.turn(),
      clocks: { wMs: tc.baseMs, bMs: tc.baseMs, lastMoveAt: moves.at(-1).at },
      result,
      endReason: reason,
      startedAt: start,
      endedAt: moves.at(-1).at,
    });
    const key = result === '1/2-1/2' ? 'draws' : result === '1-0' ? 'wins' : 'losses';
    u.stats.vsAI[key] += 1;
    n++;
  }

  for (const u of Object.values(users)) {
    u.markModified('stats');
    await u.save();
  }
  // Restore the exact walkthrough blitz ratings (no blitz games were seeded for them).
  await User.updateOne({ _id: users.riya._id }, { $set: { 'ratings.blitz': 1200 } });
  await User.updateOne({ _id: users.kabir._id }, { $set: { 'ratings.blitz': 1260 } });

  // Moderation demo data.
  await User.updateOne({ _id: users.vikram._id }, { $set: { flagged: true, flagReason: 'Average accuracy 96.8% over 6 rated games' } });
  const someGame = await Game.findOne({ $or: [{ white: users.vikram._id }, { black: users.vikram._id }] });
  await Report.create([
    { reporterId: users.arjun._id, reportedId: users.vikram._id, gameId: someGame?._id, reason: 'Played engine-perfect moves with constant 3 second thinking time.' },
    { reporterId: users.dev._id, reportedId: users.sana._id, reason: 'Rude language in chat after the game.' },
    { reporterId: users.meera._id, reportedId: users.vikram._id, reason: 'Suspicious accuracy in a lost position turnaround.', status: 'DISMISSED', reviewedBy: users.admin._id },
  ]);

  console.log(`[seed] ${Object.keys(users).length} users, ${n} finished games, 3 reports`);
  console.log('[seed] logins: admin@demo.com / Admin@123, riya@demo.com / Riya@1234, kabir@demo.com / Kabir@1234');
  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error('[seed] failed:', err);
  await mongoose.disconnect();
  process.exit(1);
});
