export const ok = (res, data, message, status = 200) =>
  res.status(status).json({ success: true, data, ...(message ? { message } : {}) });

export const created = (res, data, message) => ok(res, data, message, 201);

/** Parses ?page&limit&sort into mongoose-friendly values. */
export function parseListQuery(query, { defaultSort = '-createdAt', allowedSort = [] } = {}) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(query.limit, 10) || 20));
  let sort = typeof query.sort === 'string' ? query.sort : defaultSort;
  if (allowedSort.length && !allowedSort.includes(sort.replace(/^-/, ''))) sort = defaultSort;
  const search = typeof query.search === 'string' ? query.search.trim().slice(0, 50) : '';
  return { page, limit, sort, search, skip: (page - 1) * limit };
}

export const paginated = (items, total, { page, limit }) => ({
  items,
  page,
  limit,
  total,
  totalPages: Math.max(1, Math.ceil(total / limit)),
});

export const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
