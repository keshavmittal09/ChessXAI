import { ApiError } from '../utils/ApiError.js';

/** Validates req[part] with a zod schema and replaces it with the parsed value. */
export const validate = (schema, part = 'body') => (req, _res, next) => {
  const parsed = schema.safeParse(req[part]);
  if (!parsed.success) {
    return next(
      ApiError.badRequest(
        'Invalid input',
        parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      ),
    );
  }
  if (part === 'query') req.validQuery = parsed.data;
  else req[part] = parsed.data;
  next();
};
