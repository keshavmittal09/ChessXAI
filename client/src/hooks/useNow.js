import { useEffect, useState } from 'react';

/** Re-renders every `ms` while active; used for local clock rendering. */
export function useNow(ms = 100, active = true) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms, active]);
  return now;
}
