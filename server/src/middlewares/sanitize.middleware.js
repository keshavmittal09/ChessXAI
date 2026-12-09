import { stripMongoOperators } from '../utils/sanitize.js';

export function sanitizeBody(req, _res, next) {
  if (req.body && typeof req.body === 'object') req.body = stripMongoOperators(req.body);
  next();
}
