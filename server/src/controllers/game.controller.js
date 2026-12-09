import { Game } from '../models/index.js';
import * as games from '../services/game.service.js';
import * as analysisService from '../services/analysis.service.js';
import { ApiError } from '../utils/ApiError.js';
import { ok, created } from '../utils/response.js';
import { parseTimeControl } from '../utils/timeControl.js';
import { emitToGame } from '../realtime/emitter.js';
import { reviewExtras } from '../services/coach.service.js';

export async function liveGames(_req, res) {
  const list = await Game.find({ status: { $in: ['WAITING', 'ACTIVE'] }, mode: { $ne: 'AI' } })
    .sort({ createdAt: -1 })
    .limit(30)
    .populate('white black', 'username ratings');
  ok(res, { items: list.map((g) => {
    const s = games.toSnapshot(g);
    return { id: s.id, white: s.white, black: s.black, timeControl: s.timeControl, rated: s.rated, fen: s.fen, moveCount: s.moves.length, clocks: s.clocks, turn: s.turn };
  }) });
}

export async function getGame(req, res) {
  const snap = await games.getSnapshot(req.params.id);
  if (!snap) throw ApiError.notFound('Game not found');
  ok(res, snap);
}

export async function getPgn(req, res) {
  const game = await Game.findById(req.params.id).populate('white black', 'username ratings');
  if (!game) throw ApiError.notFound('Game not found');
  const pgn = game.pgn ?? games.buildPgn(game);
  res.setHeader('Content-Type', 'application/x-chess-pgn; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="game-${game._id}.pgn"`);
  res.send(pgn);
}

export async function createAiGame(req, res) {
  const { level, colour, timeControl } = req.body;
  const human = colour === 'random' ? (Math.random() < 0.5 ? 'white' : 'black') : colour;
  const tc = parseTimeControl(timeControl);
  const game = await games.createGame({
    white: human === 'white' ? req.user._id : null,
    black: human === 'black' ? req.user._id : null,
    timeControl: tc,
    rated: false,
    mode: 'AI',
    aiLevel: level,
    aiColor: human === 'white' ? 'b' : 'w',
  });
  created(res, await games.getSnapshot(game._id), 'AI game created');
}

export async function aiMove(req, res) {
  const game = await Game.findById(req.params.id).select('mode');
  if (!game) throw ApiError.notFound('Game not found');
  if (game.mode !== 'AI') throw ApiError.badRequest('Use the socket for live games');
  const result = await games.applyMove({ gameId: req.params.id, userId: req.user._id, uci: req.body.uci, moveNo: req.body.moveNo });
  ok(res, { moved: result.moved, over: result.over ? games.toSnapshot(result.over) : null });
}

export async function aiEnd(req, res) {
  const result = await games.endAiGame(req.params.id, req.user._id, req.body.reason);
  const g = result.over ?? result.aborted;
  ok(res, g ? games.toSnapshot(g) : null);
}

async function assertCanReview(req) {
  const game = await Game.findById(req.params.id).select('status white black');
  if (!game) throw ApiError.notFound('Game not found');
  if (!['FINISHED', 'VOIDED'].includes(game.status)) throw ApiError.badRequest('Game Review is available once the game has finished');
  return game;
}

/** Analysis + instant engine notes per move + COACH-2 summaries for both sides. */
async function withExtras(gameId, analysis) {
  const game = await Game.findById(gameId).select('initialFen moves');
  const { explanations, ...rest } = analysis.toObject();
  return { ...rest, coached: Object.fromEntries(explanations instanceof Map ? explanations : Object.entries(explanations ?? {})), ...reviewExtras(game, analysis) };
}

export async function getAnalysis(req, res) {
  await assertCanReview(req);
  const a = await analysisService.getAnalysis(req.params.id);
  if (!a) throw ApiError.notFound('No analysis yet');
  ok(res, await withExtras(req.params.id, a));
}

export async function postAnalysis(req, res) {
  await assertCanReview(req);
  const { analysis, cached } = await analysisService.saveAnalysis(req.params.id, req.user._id, req.body);
  if (!cached) emitToGame(req.params.id, 'analysis:ready', { gameId: req.params.id });
  (cached ? ok : created)(res, await withExtras(req.params.id, analysis), cached ? 'Analysis already cached' : 'Analysis saved');
}
