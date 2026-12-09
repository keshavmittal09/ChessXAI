import crypto from 'node:crypto';
import { Challenge, User } from '../models/index.js';
import * as games from '../services/game.service.js';
import { ApiError } from '../utils/ApiError.js';
import { ok, created, escapeRegex } from '../utils/response.js';
import { parseTimeControl } from '../utils/timeControl.js';
import { emitToUser } from '../realtime/emitter.js';

const TTL_MS = 30 * 60 * 1000;

export async function createChallenge(req, res) {
  const { timeControl, rated, colour, to } = req.body;
  let toUser = null;
  if (to) {
    toUser = await User.findOne({ usernameLower: new RegExp(`^${escapeRegex(to.toLowerCase())}$`) });
    if (!toUser) throw ApiError.notFound('No user with that username');
    if (String(toUser._id) === String(req.user._id)) throw ApiError.badRequest('You cannot challenge yourself');
  }
  const challenge = await Challenge.create({
    from: req.user._id,
    to: toUser?._id ?? null,
    token: crypto.randomBytes(12).toString('base64url'),
    timeControl,
    rated,
    colour,
    expiresAt: new Date(Date.now() + TTL_MS),
  });
  if (toUser) {
    emitToUser(toUser._id, 'challenge:received', { token: challenge.token, from: req.user.username, timeControl, rated });
  }
  created(res, { token: challenge.token, expiresAt: challenge.expiresAt });
}

export async function getChallenge(req, res) {
  const c = await Challenge.findOne({ token: req.params.token }).populate('from', 'username ratings');
  if (!c || c.expiresAt < new Date()) throw ApiError.notFound('Challenge expired or not found');
  ok(res, {
    token: c.token,
    from: { id: String(c.from._id), username: c.from.username, ratings: c.from.ratings },
    timeControl: c.timeControl,
    rated: c.rated,
    colour: c.colour,
    gameId: c.gameId ? String(c.gameId) : null,
    expiresAt: c.expiresAt,
  });
}

export async function acceptChallenge(req, res) {
  const c = await Challenge.findOne({ token: req.params.token });
  if (!c || c.expiresAt < new Date()) throw ApiError.notFound('Challenge expired or not found');
  if (c.gameId) return ok(res, { gameId: String(c.gameId) });
  if (String(c.from) === String(req.user._id)) throw ApiError.badRequest('Share this link with a friend; you cannot accept your own challenge');
  if (c.to && String(c.to) !== String(req.user._id)) throw ApiError.forbidden('This challenge was sent to someone else');

  const creatorIsWhite = c.colour === 'white' || (c.colour === 'random' && Math.random() < 0.5);
  const game = await games.createGame({
    white: creatorIsWhite ? c.from : req.user._id,
    black: creatorIsWhite ? req.user._id : c.from,
    timeControl: parseTimeControl(c.timeControl),
    rated: c.rated,
    mode: 'CHALLENGE',
  });
  // Claim the challenge atomically so two acceptors can't both start a game.
  const claimed = await Challenge.findOneAndUpdate({ _id: c._id, gameId: null }, { $set: { gameId: game._id } }, { new: true });
  if (!claimed) {
    await games.abortGame(game._id);
    const again = await Challenge.findById(c._id);
    return ok(res, { gameId: String(again.gameId) });
  }
  emitToUser(c.from, 'match:found', { gameId: String(game._id), colour: creatorIsWhite ? 'white' : 'black', opponent: { username: req.user.username } });
  ok(res, { gameId: String(game._id) });
}
