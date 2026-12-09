import { Router } from 'express';
import { asyncHandler as h } from '../utils/asyncHandler.js';
import { requireAuth, requireRole } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import { authLimiter, coachLimiter } from '../middlewares/rateLimit.middleware.js';
import * as v from '../validators/index.js';
import * as auth from '../controllers/auth.controller.js';
import * as gamesC from '../controllers/game.controller.js';
import * as challenges from '../controllers/challenge.controller.js';
import * as coach from '../controllers/coach.controller.js';
import * as users from '../controllers/user.controller.js';
import * as reports from '../controllers/report.controller.js';
import * as admin from '../controllers/admin.controller.js';

const r = Router();
const id = validate(v.gameIdParam, 'params');

r.get('/health', (_req, res) => res.json({ success: true, data: { ok: true, ts: Date.now() } }));

// Auth (rate limited)
r.post('/auth/register', authLimiter, validate(v.registerSchema), h(auth.register));
r.post('/auth/login', authLimiter, validate(v.loginSchema), h(auth.login));
r.post('/auth/logout', requireAuth, h(auth.logout));
r.get('/auth/me', requireAuth, h(auth.me));

// Games
r.get('/games/live', h(gamesC.liveGames));
r.post('/games/ai', requireAuth, validate(v.createAiGameSchema), h(gamesC.createAiGame));
r.post('/games/ai/:id/moves', requireAuth, id, validate(v.aiMoveSchema), h(gamesC.aiMove));
r.post('/games/ai/:id/end', requireAuth, id, validate(v.aiEndSchema), h(gamesC.aiEnd));
r.get('/games/:id', id, h(gamesC.getGame));
r.get('/games/:id/pgn', id, h(gamesC.getPgn));
r.get('/games/:id/analysis', requireAuth, id, h(gamesC.getAnalysis));
r.post('/games/:id/analysis', requireAuth, id, validate(v.analysisSchema), h(gamesC.postAnalysis));

// Challenges
r.post('/challenges', requireAuth, validate(v.challengeSchema), h(challenges.createChallenge));
r.get('/challenges/:token', h(challenges.getChallenge));
r.post('/challenges/:token/accept', requireAuth, h(challenges.acceptChallenge));

// Coach
r.post('/coach/explain', requireAuth, coachLimiter, validate(v.explainSchema), h(coach.explain));
r.post('/coach/summary', requireAuth, coachLimiter, validate(v.summarySchema), h(coach.summary));

// Users, leaderboard, puzzles, reports
r.get('/users/:username', h(users.profile));
r.get('/users/:username/games', h(users.userGames));
r.get('/leaderboard', h(users.leaderboard));
r.get('/puzzles/me', requireAuth, h(users.myPuzzles));
r.post('/reports', requireAuth, validate(v.reportSchema), h(reports.createReport));

// Admin (role checked on the server for every route)
const isAdmin = [requireAuth, requireRole('ADMIN')];
r.get('/admin/stats', ...isAdmin, h(admin.stats));
r.get('/admin/reports', ...isAdmin, h(admin.listReports));
r.patch('/admin/reports/:id', ...isAdmin, id, validate(v.reportUpdateSchema), h(admin.updateReport));
r.get('/admin/users', ...isAdmin, h(admin.listUsers));
r.patch('/admin/users/:id', ...isAdmin, id, validate(v.userUpdateSchema), h(admin.updateUser));
r.get('/admin/games', ...isAdmin, h(admin.recentGames));
r.patch('/admin/games/:id/void', ...isAdmin, id, h(admin.voidGameHandler));

export default r;
