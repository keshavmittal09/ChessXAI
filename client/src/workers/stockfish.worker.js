// Engine client for Stockfish 19 (lite, single-threaded WASM). The engine file itself runs as
// a dedicated Web Worker (public/stockfish/...), so search never touches the UI thread.
// This module wraps it with a promise API, a job queue and cancellation.
const ENGINE_URL = '/stockfish/stockfish-19-lite-single.js';

export class StockfishEngine {
  constructor() {
    this.worker = new Worker(ENGINE_URL);
    this.listeners = new Set();
    this.queue = Promise.resolve();
    this.worker.onmessage = (e) => {
      const line = typeof e.data === 'string' ? e.data : String(e.data);
      this.listeners.forEach((fn) => fn(line));
    };
    this.ready = this.handshake();
  }

  send(cmd) {
    this.worker.postMessage(cmd);
  }

  waitFor(predicate, onLine) {
    return new Promise((resolve) => {
      const fn = (line) => {
        onLine?.(line);
        if (predicate(line)) {
          this.listeners.delete(fn);
          resolve(line);
        }
      };
      this.listeners.add(fn);
    });
  }

  async handshake() {
    const ok = this.waitFor((l) => l === 'uciok');
    this.send('uci');
    await ok;
    const ready = this.waitFor((l) => l === 'readyok');
    this.send('isready');
    await ready;
  }

  /**
   * Searches a position. Returns { bestmove, cp | mate (side-to-move POV), pv[], depth }.
   * Jobs are serialised; `cancel()` stops the running search early.
   */
  analyse(fen, { depth, movetime, skill } = {}) {
    const job = this.queue.then(async () => {
      await this.ready;
      if (typeof skill === 'number') this.send(`setoption name Skill Level value ${skill}`);
      let info = { cp: 0, pv: [], depth: 0 };
      const done = this.waitFor(
        (l) => l.startsWith('bestmove'),
        (l) => {
          if (!l.startsWith('info') || !l.includes(' pv ') || l.includes('multipv 2')) return;
          const d = /\bdepth (\d+)/.exec(l);
          const cp = /score cp (-?\d+)/.exec(l);
          const mate = /score mate (-?\d+)/.exec(l);
          const pv = / pv (.+)$/.exec(l);
          info = {
            depth: d ? Number(d[1]) : info.depth,
            cp: cp ? Number(cp[1]) : undefined,
            mate: mate ? Number(mate[1]) : undefined,
            pv: pv ? pv[1].trim().split(/\s+/) : info.pv,
          };
        },
      );
      this.send(`position fen ${fen}`);
      const go = ['go'];
      if (depth) go.push(`depth ${depth}`);
      if (movetime) go.push(`movetime ${movetime}`);
      this.send(go.join(' '));
      const line = await done;
      const best = line.split(' ')[1];
      return { ...info, bestmove: best && best !== '(none)' ? best : null };
    });
    this.queue = job.catch(() => {});
    return job;
  }

  cancel() {
    this.send('stop');
  }

  terminate() {
    this.worker.terminate();
  }
}
