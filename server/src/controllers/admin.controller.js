import { User, Game, Report } from '../models/index.js';
import { voidGame } from '../services/game.service.js';
import { ApiError } from '../utils/ApiError.js';
import { ok, paginated, parseListQuery, escapeRegex } from '../utils/response.js';
import { disconnectUser, onlineUserCount } from '../realtime/emitter.js';
import * as matchmaking from '../services/matchmaking.service.js';

export async function stats(_req, res) {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const [liveGames, gamesToday, users, flagged, openReports] = await Promise.all([
    Game.countDocuments({ status: { $in: ['WAITING', 'ACTIVE'] }, mode: { $ne: 'AI' } }),
    Game.countDocuments({ createdAt: { $gte: startOfDay } }),
    User.countDocuments(),
    User.countDocuments({ flagged: true }),
    Report.countDocuments({ status: 'OPEN' }),
  ]);
  ok(res, { onlineUsers: onlineUserCount(), liveGames, gamesToday, users, flagged, openReports, inQueue: matchmaking.size() });
}

export async function listReports(req, res) {
  const q = parseListQuery(req.query);
  const filter = req.query.status ? { status: String(req.query.status) } : {};
  const [items, total] = await Promise.all([
    Report.find(filter).sort(q.sort).skip(q.skip).limit(q.limit).populate('reporterId reportedId', 'username flagged isBanned'),
    Report.countDocuments(filter),
  ]);
  ok(res, paginated(items, total, q));
}

export async function updateReport(req, res) {
  const report = await Report.findByIdAndUpdate(
    req.params.id,
    { $set: { status: req.body.status, reviewedBy: req.user._id } },
    { new: true },
  );
  if (!report) throw ApiError.notFound('Report not found');
  ok(res, report);
}

export async function listUsers(req, res) {
  const q = parseListQuery(req.query, { allowedSort: ['createdAt', 'username', 'ratings.blitz'] });
  const filter = {};
  if (q.search) filter.$or = [{ usernameLower: new RegExp(escapeRegex(q.search.toLowerCase())) }, { email: new RegExp(escapeRegex(q.search.toLowerCase())) }];
  if (req.query.flagged === 'true') filter.flagged = true;
  const [users, total] = await Promise.all([User.find(filter).sort(q.sort).skip(q.skip).limit(q.limit), User.countDocuments(filter)]);
  ok(
    res,
    paginated(
      users.map((u) => ({ ...u.toSelf(), flagged: u.flagged, flagReason: u.flagReason ?? null })),
      total,
      q,
    ),
  );
}

export async function updateUser(req, res) {
  const target = await User.findById(req.params.id);
  if (!target) throw ApiError.notFound('User not found');
  if (target.role === 'ADMIN' && req.body.isBanned) throw ApiError.forbidden('Admins cannot be banned');
  if (req.body.isBanned !== undefined) target.isBanned = req.body.isBanned;
  if (req.body.flagged !== undefined) {
    target.flagged = req.body.flagged;
    if (!req.body.flagged) target.flagReason = undefined;
  }
  await target.save();
  if (target.isBanned) {
    matchmaking.leave(target._id);
    await disconnectUser(target._id, 'BANNED');
  }
  ok(res, { ...target.toSelf(), flagged: target.flagged });
}

export async function voidGameHandler(req, res) {
  const game = await voidGame(req.params.id, req.user._id);
  ok(res, { id: String(game._id), status: game.status }, 'Game voided and ratings reverted');
}

export async function recentGames(req, res) {
  const q = parseListQuery(req.query);
  const filter = req.query.status ? { status: String(req.query.status) } : { mode: { $ne: 'AI' } };
  const [items, total] = await Promise.all([
    Game.find(filter).sort(q.sort).skip(q.skip).limit(q.limit).select('-moves -pgn').populate('white black', 'username'),
    Game.countDocuments(filter),
  ]);
  ok(
    res,
    paginated(
      items.map((g) => ({
        id: String(g._id),
        white: g.white?.username ?? `AI L${g.aiLevel}`,
        black: g.black?.username ?? `AI L${g.aiLevel}`,
        status: g.status,
        rated: g.rated,
        result: g.result,
        endReason: g.endReason,
        ratingDelta: g.ratingDelta,
        category: g.timeControl.category,
        createdAt: g.createdAt,
      })),
      total,
      q,
    ),
  );
}
