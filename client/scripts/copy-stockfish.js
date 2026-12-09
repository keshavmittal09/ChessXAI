// Copies the single-threaded lite Stockfish WASM build into public/ so it can be
// loaded as a Web Worker (no cross-origin isolation headers needed).
import { copyFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'node_modules', 'stockfish', 'bin');
const dest = join(root, 'public', 'stockfish');

if (!existsSync(src)) {
  console.warn('[copy-stockfish] stockfish package not found, skipping');
  process.exit(0);
}
mkdirSync(dest, { recursive: true });
for (const f of ['stockfish-19-lite-single.js', 'stockfish-19-lite-single.wasm']) {
  copyFileSync(join(src, f), join(dest, f));
}
console.log('[copy-stockfish] engine copied to public/stockfish');
