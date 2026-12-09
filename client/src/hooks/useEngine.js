import { useEffect, useRef } from 'react';
import { StockfishEngine } from '@/workers/stockfish.worker';

/** One engine worker per component lifetime; terminated on unmount. */
export function useEngine() {
  const ref = useRef(null);
  useEffect(() => {
    ref.current = new StockfishEngine();
    return () => {
      ref.current?.terminate();
      ref.current = null;
    };
  }, []);
  return ref;
}
