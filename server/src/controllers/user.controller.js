import { User, Game, RatingHistory } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { ok, paginated, parseListQuery, escapeRegex } from '../utils/response.js';
import { CATEGORIES } from '../utils/timeControl.js';
import { puzzlesForUser } from '../services/analysis.service.js';

async function findByUsername(username) {
  const user = await User.findOne({ usernameLower: new RegExp(`^${escapeRegex(String(username).toLowerCase())}$`) });
  if (!user) throw ApiError.notFound('Player not found');
  return user;
}

export async function profile(req, res) {
  const user = await findByUsername(req.params.username);
  const history = await RatingHistory.find({ userId: user._id }).sort({ at: 1 }).select('category rating at gameId -_id');
  const byCat = Object.fromEntries(CATEGORIES.map((c) => [c, []]));
  history.forEach((h) => byCat[h.category].push({ rating: h.rating, at: h.at, gameId: h.gameId }));
  ok(res, { user: { ...user.toPublic(), isBanned: user.isBanned }, ratingHistory: byCat, stones: await stonesFor(user) });
}

/** The Six Stones: profile achievements, each earned by a real feat on the board. */
export async function stonesFor(user) {
  const games = await Game.find({ $or: [{ white: user._id }, { black: user._id }], status: 'FINISHED' })
    .select('white black result endReason mode aiLevel timeControl.category')
    .lean();
  let wins = 0;
  let mate = false;
  let onTime = false;
  let oracle = false;
  const cats = new Set();
  for (const g of games) {
    if (g.timeControl?.category) cats.add(g.timeControl.category);
    const color = String(g.white) === String(user._id) ? 'w' : 'b';
    const won = (g.result === '1-0' && color === 'w') || (g.result === '0-1' && color === 'b');
    if (!won) continue;
    wins++;
    if (g.endReason === 'CHECKMATE') mate = true;
    if (g.endReason === 'TIMEOUT') onTime = true;
    if (g.mode === 'AI' && g.aiLevel >= 6) oracle = true;
  }
  const best = Math.max(...CATEGORIES.map((c) => user.ratings?.[c] ?? 0));
  return {
    space: CATEGORIES.every((c) => cats.has(c)),
    reality: mate,
    power: wins >= 10,
    time: onTime,
    mind: best >= 1400,
    soul: oracle,
  };
}

export function gameListItem(g, viewpointId) {
  const color = String(g.white?._id ?? g.white) === String(viewpointId) ? 'w' : 'b';
  const opp = color === 'w' ? g.black : g.white;
  let outcome = 'draw';
  if (g.result === '1-0') outcome = color === 'w' ? 'win' : 'loss';
  if (g.result === '0-1') outcome = color === 'b' ? 'win' : 'loss';
  return {
    id: String(g._id),
    color,
    opponent: opp?.username ? { username: opp.username } : { username: `Stockfish L${g.aiLevel}`, isAI: true },
    mode: g.mode,
    rated: g.rated,
    timeControl: g.timeControl,
    status: g.status,
    result: g.result,
    endReason: g.endReason,
    outcome: g.status === 'FINISHED' ? outcome : g.status.toLowerCase(),
    ratingDelta: g.ratingDelta?.[color] ?? null,
    moves: g.moves?.length ?? 0,
    endedAt: g.endedAt,
  };
}

export async function userGames(req, res) {
  const user = await findByUsername(req.params.username);
  const q = parseListQuery(req.query, { defaultSort: '-endedAt', allowedSort: ['endedAt', 'createdAt'] });
  const filter = { $or: [{ white: user._id }, { black: user._id }], status: { $in: ['FINISHED', 'VOIDED'] } };
  if (req.query.mode === 'AI') filter.mode = 'AI';
  if (req.query.mode === 'HUMAN') filter.mode = { $ne: 'AI' };
  const [items, total] = await Promise.all([
    Game.find(filter).sort(q.sort).skip(q.skip).limit(q.limit).select('-moves.fen -pgn').populate('white black', 'username'),
    Game.countDocuments(filter),
  ]);
  ok(res, paginated(items.map((g) => gameListItem(g, user._id)), total, q));
}

export async function leaderboard(req, res) {
  const category = CATEGORIES.includes(req.query.category) ? req.query.category : 'blitz';
  const q = parseListQuery(req.query);
  const filter = { isBanned: false, role: 'PLAYER' };
  if (q.search) filter.usernameLower = new RegExp(escapeRegex(q.search.toLowerCase()));
  const [users, total] = await Promise.all([
    User.find(filter).sort({ [`ratings.${category}`]: -1, createdAt: 1 }).skip(q.skip).limit(q.limit),
    User.countDocuments(filter),
  ]);
  const items = users.map((u, i) => ({
    rank: q.skip + i + 1,
    username: u.username,
    rating: u.ratings[category],
    games: u.gamesPlayed[category],
    stats: u.stats[category],
  }));
  ok(res, { category, ...paginated(items, total, q) });
}

export async function myPuzzles(req, res) {
  ok(res, { items: await puzzlesForUser(req.user._id) });
}
