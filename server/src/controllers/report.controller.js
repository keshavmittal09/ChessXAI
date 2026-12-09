import { Report, User, Game } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { created, escapeRegex } from '../utils/response.js';

export async function createReport(req, res) {
  const { reportedUsername, gameId, reason } = req.body;
  const reported = await User.findOne({ usernameLower: new RegExp(`^${escapeRegex(reportedUsername.toLowerCase())}$`) });
  if (!reported) throw ApiError.notFound('Player not found');
  if (String(reported._id) === String(req.user._id)) throw ApiError.badRequest('You cannot report yourself');
  if (gameId) {
    const game = await Game.findById(gameId).select('white black');
    if (!game) throw ApiError.notFound('Game not found');
  }
  const report = await Report.create({ reporterId: req.user._id, reportedId: reported._id, gameId, reason });
  created(res, { id: String(report._id) }, 'Report submitted');
}
