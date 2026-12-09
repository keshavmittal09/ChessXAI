import { useEffect, useRef } from 'react';
import { pieceSrc } from './PieceIcon';
import { sounds } from '@/lib/sounds';

const FILES = 'abcdefgh';
const ASH = [150, 138, 122];

/**
 * Checkmate: the mated king turns to ash and drifts away, grain by grain.
 * The particles are sampled from the real piece image, so it dissolves in its own shape.
 * Calls onHide once the canvas has taken over drawing the king, and does nothing under reduced motion.
 */
export default function KingDust({ square, color, orientation, onHide }) {
  const ref = useRef(null);
  const hide = useRef(onHide);

  useEffect(() => {
    hide.current = onHide;
  });

  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const canvas = ref.current;
    const g = canvas.getContext('2d');
    let raf = 0;
    let cancelled = false;
    const img = new Image();
    img.src = pieceSrc(`${color}K`);
    img.onload = () => {
      if (cancelled) return;
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(devicePixelRatio || 1, 2);
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const sq = rect.width / 8;
      const f = FILES.indexOf(square[0]);
      const r = Number(square[1]);
      const col = orientation === 'white' ? f : 7 - f;
      const row = orientation === 'white' ? 8 - r : r - 1;
      const ox = col * sq;
      const oy = row * sq;

      // Sample the king's pixels.
      const size = Math.max(16, Math.round(sq));
      const off = document.createElement('canvas');
      off.width = size;
      off.height = size;
      const og = off.getContext('2d');
      og.drawImage(img, 0, 0, size, size);
      const data = og.getImageData(0, 0, size, size).data;
      const step = size > 70 ? 2 : 1.5;
      const grains = [];
      for (let y = 0; y < size; y += step) {
        for (let x = 0; x < size; x += step) {
          const i = (Math.floor(y) * size + Math.floor(x)) * 4;
          if (data[i + 3] < 120) continue;
          const mix = 0.45;
          grains.push({
            x: ox + (x / size) * sq,
            y: oy + (y / size) * sq,
            c: `rgb(${Math.round(data[i] * (1 - mix) + ASH[0] * mix)},${Math.round(data[i + 1] * (1 - mix) + ASH[1] * mix)},${Math.round(data[i + 2] * (1 - mix) + ASH[2] * mix)})`,
            // Crumbles from the crown down and from one side, with some randomness so it reads as ash, not a wipe.
            delay: 350 + (1 - x / size) * 700 + (y / size) * 450 + Math.random() * 600,
            vx: 0.45 + Math.random() * 1.4,
            vy: -0.25 - Math.random() * 0.9,
            phase: Math.random() * 6.28,
            s: step * (0.7 + Math.random() * 0.6),
          });
        }
      }
      hide.current?.();
      sounds.dust();
      const start = performance.now();
      const life = 2300;
      const frame = (t) => {
        const age = t - start;
        g.clearRect(0, 0, rect.width, rect.height);
        let alive = 0;
        for (const p of grains) {
          const k = age - p.delay;
          if (k <= 0) {
            g.globalAlpha = 1;
            g.fillStyle = p.c;
            g.fillRect(p.x, p.y, p.s, p.s);
            alive++;
            continue;
          }
          if (k > life) continue;
          alive++;
          const q = k / 16;
          g.globalAlpha = Math.max(0, 1 - k / life);
          g.fillStyle = p.c;
          g.fillRect(p.x + p.vx * q + Math.sin(p.phase + k / 260) * 3, p.y + p.vy * q - (k / 1000) ** 2 * 18, p.s, p.s);
        }
        if (alive) raf = requestAnimationFrame(frame);
        else g.clearRect(0, 0, rect.width, rect.height);
      };
      raf = requestAnimationFrame(frame);
    };
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
  }, [square, color, orientation]);

  return <canvas ref={ref} aria-hidden className="pointer-events-none absolute inset-0 z-10 h-full w-full" />;
}
