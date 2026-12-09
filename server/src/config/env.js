import 'dotenv/config';

function required(name, fallback) {
  const value = process.env[name] ?? fallback;
  if (value === undefined || value === '') throw new Error(`Missing required env var ${name}`);
  return value;
}

const isProd = process.env.NODE_ENV === 'production';
const jwtSecret = required('JWT_SECRET', isProd ? undefined : 'dev_secret_change_me');
if (isProd && jwtSecret === 'change_me') throw new Error('JWT_SECRET must be changed in production');

export const env = {
  isProd,
  port: Number(process.env.PORT ?? 5000),
  mongoUri: required('MONGO_URI', 'mongodb://127.0.0.1:27017/chess?replicaSet=rs0'),
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '7d',
  clientUrls: (process.env.CLIENT_URL ?? 'http://localhost:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  aiApiKey: process.env.AI_API_KEY ?? '',
  aiModel: process.env.AI_MODEL ?? 'gemini-3.5-flash-lite',
  eloK: Number(process.env.ELO_K ?? 32),
  abortWindowMs: Number(process.env.ABORT_WINDOW_MS ?? 20000),
  disconnectClaimMs: Number(process.env.DISCONNECT_CLAIM_MS ?? 60000),
};
