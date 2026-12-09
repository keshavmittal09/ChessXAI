import mongoose from 'mongoose';
import { ApiError } from '../utils/ApiError.js';
import { GameError } from '../services/game.service.js';

const GAME_ERROR_STATUS = { NOT_FOUND: 404, NOT_A_PLAYER: 403, GAME_OVER: 409, STALE_MOVE: 409 };

export function notFound(req, _res, next) {
  next(ApiError.notFound(`Route ${req.method} ${req.originalUrl} not found`));
}

export function errorHandler(err, _req, res, _next) {
  let status = 500;
  let body = { code: 'SERVER_ERROR', message: 'Something went wrong' };

  if (err instanceof ApiError) {
    status = err.status;
    body = { code: err.code, message: err.message, ...(err.details ? { details: err.details } : {}) };
  } else if (err instanceof GameError) {
    status = GAME_ERROR_STATUS[err.code] ?? 400;
    body = { code: err.code, message: err.message };
  } else if (err instanceof mongoose.Error.CastError) {
    status = 404;
    body = { code: 'NOT_FOUND', message: 'Not found' };
  } else if (err?.code === 11000) {
    status = 409;
    const field = Object.keys(err.keyPattern ?? {})[0] ?? 'value';
    body = { code: 'CONFLICT', message: `That ${field.replace('Lower', '')} is already taken` };
  } else if (err?.type === 'entity.parse.failed') {
    status = 400;
    body = { code: 'VALIDATION_ERROR', message: 'Malformed JSON body' };
  } else {
    console.error(err);
  }
  res.status(status).json({ success: false, error: body });
}
