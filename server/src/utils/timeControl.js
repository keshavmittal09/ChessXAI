export const TIME_CONTROLS = ['1+0', '3+2', '5+0', '10+0'];

/** "3+2" -> { baseMs, incMs, category, label } */
export function parseTimeControl(label) {
  const m = /^(\d{1,2})\+(\d{1,2})$/.exec(String(label));
  if (!m) return null;
  const baseMs = Number(m[1]) * 60_000;
  const incMs = Number(m[2]) * 1000;
  if (baseMs <= 0) return null;
  return { baseMs, incMs, category: categoryOf(baseMs, incMs), label };
}

/** Lichess-style estimate: base + 40 * increment. */
export function categoryOf(baseMs, incMs) {
  const est = baseMs / 1000 + 40 * (incMs / 1000);
  if (est < 180) return 'bullet';
  if (est < 480) return 'blitz';
  return 'rapid';
}

export const CATEGORIES = ['bullet', 'blitz', 'rapid'];
