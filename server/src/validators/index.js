import { z } from 'zod';
import { TIME_CONTROLS } from '../utils/timeControl.js';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
const timeControl = z.enum(TIME_CONTROLS);

export const registerSchema = z.object({
  username: z.string().trim().min(3).max(20).regex(/^[a-zA-Z0-9_]+$/, 'Letters, numbers and _ only'),
  email: z.string().trim().toLowerCase().email(),
  password: z
    .string()
    .min(8, 'At least 8 characters')
    .max(72)
    .regex(/[A-Za-z]/, 'Must contain a letter')
    .regex(/\d/, 'Must contain a number'),
});

export const loginSchema = z.object({
  login: z.string().trim().min(3).max(100), // email or username
  password: z.string().min(1).max(72),
});

export const gameIdParam = z.object({ id: objectId });

export const createAiGameSchema = z.object({
  level: z.number().int().min(1).max(8),
  colour: z.enum(['white', 'black', 'random']).default('random'),
  timeControl: timeControl.default('10+0'),
});

export const aiMoveSchema = z.object({
  uci: z.string().regex(/^[a-h][1-8][a-h][1-8][qrbn]?$/),
  moveNo: z.number().int().min(0),
});

export const aiEndSchema = z.object({ reason: z.enum(['RESIGN', 'TIMEOUT', 'AI_TIMEOUT', 'ABORT']) });

export const challengeSchema = z.object({
  timeControl,
  rated: z.boolean().default(false),
  colour: z.enum(['white', 'black', 'random']).default('random'),
  to: z.string().trim().max(20).optional(),
});

export const analysisSchema = z.object({
  depth: z.number().int().min(1).max(30),
  evals: z
    .array(
      z.object({
        cp: z.number().optional(),
        mate: z.number().int().optional().nullable(),
        bestUci: z.string().max(5).optional().nullable(),
        pv: z.array(z.string().max(5)).max(30).optional(),
      }),
    )
    .max(1200),
});

export const explainSchema = z.object({ gameId: objectId, ply: z.number().int().min(1) });
export const summarySchema = z.object({ gameId: objectId, color: z.enum(['w', 'b']).optional() });

export const reportSchema = z.object({
  reportedUsername: z.string().trim().min(3).max(20),
  gameId: objectId.optional(),
  reason: z.string().trim().min(5).max(500),
});

export const reportUpdateSchema = z.object({ status: z.enum(['OPEN', 'DISMISSED', 'ACTIONED']) });
export const userUpdateSchema = z.object({ isBanned: z.boolean().optional(), flagged: z.boolean().optional() });
