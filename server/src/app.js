import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import morgan from 'morgan';
import { env } from './config/env.js';
import routes from './routes/index.js';
import { apiLimiter } from './middlewares/rateLimit.middleware.js';
import { sanitizeBody } from './middlewares/sanitize.middleware.js';
import { notFound, errorHandler } from './middlewares/error.middleware.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({ origin: env.clientUrls, credentials: true }));
  app.use(compression());
  app.use(express.json({ limit: '1mb' }));
  app.use(sanitizeBody);
  if (!env.isProd && process.env.NODE_ENV !== 'test') app.use(morgan('dev'));

  app.get('/', (_req, res) => res.json({ success: true, data: { name: 'Chess Arena API', docs: '/api/v1/health' } }));
  app.use('/api/v1', apiLimiter, routes);
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
