// Game Review analysis (REV-1/REV-2). The browser runs Stockfish in a Web Worker and posts
// raw evals; the server re-validates every engine move against the real positions and then
// computes classifications + accuracy ITSELF, so a client cannot post fake accuracy.
import { Chess } from 'chess.js';
import { Analysis, Game, User } from '../models/index.js';
import { analyseEvals } from './classify.service.js';
import { uciToMove, UCI_RE } from './rules.service.js';
import { ApiError } from '../utils/ApiError.js';

const MAX_PV = 12;
const CHEAT_MIN_GAMES = 5;
const CHEAT_ACCURACY = 95;

function cleanEval(raw, chess) {
  const out = { ply: raw.ply };
  if (typeof raw.mate === 'number' && Number.isFinite(raw.mate)) out.mate = Math.trunc(Math.max(-500, Math.min(500, raw.mate)));
  else out.cp = Math.trunc(Math.max(-10000, Math.min(10000, Number(raw.cp) || 0)));

  const legal = new Set(chess.moves({ verbose: true }).map((m) => m.from + m.to + (m.promotion ?? '')));
  if (typeof raw.bestUci === 'string' && legal.has(raw.bestUci)) out.bestUci = raw.bestUci;

  // Keep only the legal prefix of the principal variation.
  out.pv = [];
  if (Array.isArray(raw.pv)) {
    const probe = new Chess(chess.fen());
    for (const uci of raw.pv.slice(0, MAX_PV)) {
      if (typeof uci !== 'string' || !UCI_RE.test(uci)) break;
      try {
        probe.move(uciToMove(uci));
        out.pv.push(uci);
      } catch {
        break;
      }
    }
  }
  if (out.bestUci && out.pv[0] !== out.bestUci) out.pv = [out.bestUci];
  return out;
}

export const ANALYSIS_ALGO = 2;

/** Returns the cached analysis, upgrading it in place if it was computed by an older algorithm. */
export async function getAnalysis(gameId) {
  const a = await Analysis.findOne({ gameId });
  if (!a || a.algo === ANALYSIS_ALGO) return a;
  const game = await Game.findById(gameId).select('initialFen moves.uci');
  if (!game) return a;
  const computed = analyseEvals(
    a.evals.map((e) => e.toObject()),
    game.moves.map((m) => m.uci),
    new Chess(game.initialFen).turn(),
  );
  Object.assign(a, computed, { algo: ANALYSIS_ALGO });
  await a.save();
  return a;
}

export async function saveAnalysis(gameId, userId, { depth, evals }) {
  const existing = await Analysis.findOne({ gameId });
  if (existing) return { analysis: existing, cached: true };

  const game = await Game.findById(gameId);
  if (!game) throw ApiError.notFound('Game not found');
  if (!['FINISHED', 'VOIDED'].includes(game.status)) throw ApiError.badRequest('Only finished games can be analysed');
  if (!Array.isArray(evals) || evals.length !== game.moves.length + 1) {
    throw ApiError.badRequest(`Expected ${game.moves.length + 1} evaluations (one per position)`);
  }

  const chess = new Chess(game.initialFen);
  const clean = [];
  for (let i = 0; i <= game.moves.length; i++) {
    clean.push(cleanEval({ ...evals[i], ply: i }, chess));
    if (i < game.moves.length) chess.move(uciToMove(game.moves[i].uci));
  }

  const firstMover = new Chess(game.initialFen).turn();
  const computed = analyseEvals(
    clean,
    game.moves.map((m) => m.uci),
    firstMover,
  );

  let analysis;
  try {
    analysis = await Analysis.create({
      gameId,
      depth: Math.max(1, Math.min(30, Number(depth) || 12)),
      evals: clean,
      ...computed,
      algo: ANALYSIS_ALGO,
      createdBy: userId,
    });
  } catch (err) {
    if (err.code === 11000) return { analysis: await Analysis.findOne({ gameId }), cached: true };
    throw err;
  }

  if (game.rated) await updateCheatFlags(game).catch((e) => console.error('[cheat]', e.message));
  return { analysis, cached: false };
}

/** CHEAT-1: flag accounts whose average accuracy is above 95% over 5+ analysed rated games. */
export async function updateCheatFlags(game) {
  for (const color of ['w', 'b']) {
    const userId = color === 'w' ? game.white : game.black;
    if (!userId) continue;
    const games = await Game.find({
      rated: true,
      status: 'FINISHED',
      $or: [{ white: userId }, { black: userId }],
    })
      .sort({ endedAt: -1 })
      .limit(20)
      .select('_id white');
    const analyses = await Analysis.find({ gameId: { $in: games.map((g) => g._id) } }).select('gameId accuracy');
    const byGame = new Map(games.map((g) => [String(g._id), String(g.white) === String(userId) ? 'w' : 'b']));
    const accs = analyses.map((a) => a.accuracy?.[byGame.get(String(a.gameId))]).filter((x) => typeof x === 'number');
    if (accs.length >= CHEAT_MIN_GAMES) {
      const avg = accs.reduce((s, x) => s + x, 0) / accs.length;
      if (avg > CHEAT_ACCURACY) {
        await User.updateOne(
          { _id: userId, flagged: false },
          { $set: { flagged: true, flagReason: `Average accuracy ${avg.toFixed(1)}% over ${accs.length} rated games` } },
        );
      }
    }
  }
}

/** PUZ-1: "find the move you missed" from this user's own analysed blunders. */
export async function puzzlesForUser(userId, limit = 20) {
  const games = await Game.find({ status: 'FINISHED', $or: [{ white: userId }, { black: userId }] })
    .sort({ endedAt: -1 })
    .limit(60)
    .select('_id white black moves initialFen');
  const analyses = await Analysis.find({ gameId: { $in: games.map((g) => g._id) } }).select('gameId evals classifications lossPawns');
  const gameById = new Map(games.map((g) => [String(g._id), g]));
  const puzzles = [];

  for (const a of analyses) {
    const game = gameById.get(String(a.gameId));
    const myColor = String(game.white) === String(userId) ? 'w' : 'b';
    a.classifications.forEach((cls, i) => {
      if (!['Blunder', 'Mistake'].includes(cls)) return;
      const mv = game.moves[i];
      const best = a.evals[i]?.bestUci;
      if (mv.by !== myColor || !best) return;
      const fen = i === 0 ? game.initialFen : game.moves[i - 1].fen;
      const chess = new Chess(fen);
      const bestSan = chess.move(uciToMove(best)).san;
      puzzles.push({
        id: `${a.gameId}-${i + 1}`,
        gameId: String(a.gameId),
        ply: i + 1,
        fen,
        color: myColor,
        solutionUci: best,
        solutionSan: bestSan,
        playedSan: mv.san,
        lossPawns: a.lossPawns[i],
        classification: cls,
      });
    });
  }
  return puzzles.sort((x, y) => y.lossPawns - x.lossPawns).slice(0, limit);
}
