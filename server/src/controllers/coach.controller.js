import { Game } from '../models/index.js';
import { getAnalysis } from '../services/analysis.service.js';
import { buildFacts, explainMove, buildSummary } from '../services/coach.service.js';
import { colorOf } from '../services/game.service.js';
import { ApiError } from '../utils/ApiError.js';
import { ok } from '../utils/response.js';

async function load(gameId) {
  const game = await Game.findById(gameId);
  if (!game) throw ApiError.notFound('Game not found');
  const analysis = await getAnalysis(gameId);
  if (!analysis) throw ApiError.notFound('Run the engine analysis first');
  return { game, analysis };
}

export async function explain(req, res) {
  const { gameId, ply } = req.body;
  const { game, analysis } = await load(gameId);
  const facts = buildFacts(game, analysis, ply);
  if (!facts) throw ApiError.badRequest('No such move');
  const cached = analysis.explanations?.get(String(ply));
  if (cached) return ok(res, { ply, text: cached, source: 'cache', facts });
  const out = await explainMove(facts);
  analysis.explanations.set(String(ply), out.text);
  await analysis.save();
  ok(res, { ply, ...out });
}

export async function summary(req, res) {
  const { game, analysis } = await load(req.body.gameId);
  const color = req.body.color ?? colorOf(game, req.user._id) ?? 'w';
  ok(res, buildSummary(game, analysis, color));
}
