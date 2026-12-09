import { useEffect, useRef } from 'react';
import { afterUnlock, sounds } from '@/lib/sounds';

// Gauntlet order: Space, Mind, Reality, Power, Time, Soul.
const STONES = ['#4f8dff', '#ffd23f', '#ff4d5e', '#a65cff', '#3ddc84', '#ff9a3c'];
const BG = '#050c0d';
const IGNITE = 260; // ms between stones
const QUOTE_AT = 6 * IGNITE + 500;
const PROMPT_AT = QUOTE_AT + 900;
const AUTO_SNAP = 8000;

/**
 * Opening title card: the six stones ignite, "I am inevitable." appears,
 * and the visitor snaps (click / any key). The whole card then turns to dust
 * and drifts away, revealing the journey underneath.
 */
export default function SnapIntro({ onDone }) {
  const ref = useRef(null);
  const done = useRef(onDone);

  useEffect(() => {
    done.current = onDone;
  });

  useEffect(() => {
    const canvas = ref.current;
    const g = canvas.getContext('2d');
    const content = document.createElement('canvas');
    const c = content.getContext('2d');
    const dpr = Math.min(devicePixelRatio || 1, 2);
    let w = 0;
    let h = 0;
    const size = () => {
      w = innerWidth;
      h = innerHeight;
      for (const el of [canvas, content]) {
        el.width = Math.round(w * dpr);
        el.height = Math.round(h * dpr);
      }
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    size();
    addEventListener('resize', size);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const touch = matchMedia('(pointer: coarse)').matches;
    const start = performance.now();
    let raf = 0;
    let snappedAt = 0;
    let grains = null;
    const lit = new Set();

    const drawContent = (t) => {
      c.clearRect(0, 0, w, h);
      const r = Math.max(9, Math.min(w, h) * 0.024);
      const gap = r * 3.3;
      const cy = h * 0.36;
      STONES.forEach((col, i) => {
        const x = w / 2 + (i - 2.5) * gap;
        const y = cy + (i - 2.5) ** 2 * r * 0.28;
        const k = Math.min(1, Math.max(0, (t - 200 - i * IGNITE) / 420));
        // socket
        c.globalAlpha = 1;
        c.beginPath();
        c.arc(x, y, r * 1.18, 0, Math.PI * 2);
        c.strokeStyle = '#2a3c3c';
        c.lineWidth = 1.2;
        c.stroke();
        if (k <= 0) return;
        const pulse = 0.85 + Math.sin(t / 380 + i) * 0.15;
        c.save();
        c.shadowColor = col;
        c.shadowBlur = r * 2.4 * k * pulse;
        const grad = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.3, col);
        grad.addColorStop(1, '#0a0f12');
        c.globalAlpha = k;
        c.beginPath();
        // a cut gem: an octagon reads as faceted at this size
        for (let j = 0; j < 8; j++) {
          const a = (j / 8) * Math.PI * 2 + Math.PI / 8;
          c.lineTo(x + Math.cos(a) * r * k, y + Math.sin(a) * r * k);
        }
        c.closePath();
        c.fillStyle = grad;
        c.fill();
        c.restore();
      });

      const q = Math.min(1, Math.max(0, (t - QUOTE_AT) / 900));
      if (q > 0) {
        c.globalAlpha = q;
        c.textAlign = 'center';
        c.fillStyle = '#f2efe6';
        c.font = `italic ${Math.round(Math.min(w * 0.075, h * 0.12, 96))}px Georgia, 'Times New Roman', serif`;
        c.shadowColor = '#b9ffdc55';
        c.shadowBlur = 24;
        c.fillText('I am inevitable.', w / 2, h * 0.6 + (1 - q) * 12);
        c.shadowBlur = 0;
        c.fillStyle = '#9fbdb3';
        c.font = `${Math.round(Math.max(12, Math.min(w * 0.014, 16)))}px ui-sans-serif, system-ui, 'Segoe UI', sans-serif`;
        c.fillText('Six stones. One board. 14,000,605 futures.', w / 2, h * 0.6 + Math.min(w * 0.075, h * 0.12, 96) * 0.75);
      }
      c.globalAlpha = 1;
    };

    const drawPrompt = (t) => {
      const p = Math.min(1, Math.max(0, (t - PROMPT_AT) / 700));
      if (p <= 0) return;
      g.globalAlpha = p * (0.55 + Math.sin(t / 420) * 0.35);
      g.textAlign = 'center';
      g.fillStyle = '#b9d8ce';
      g.font = `600 11px ui-sans-serif, system-ui, 'Segoe UI', sans-serif`;
      g.letterSpacing = '4px';
      g.fillText(touch ? 'TAP TO SNAP' : 'CLICK OR PRESS ANY KEY TO SNAP', w / 2, h * 0.86);
      g.letterSpacing = '0px';
      g.globalAlpha = 1;
    };

    const finish = () => {
      sessionStorage.setItem('endgame-snapped', '1');
      done.current?.();
    };

    const snap = () => {
      if (snappedAt) return;
      snappedAt = performance.now();
      afterUnlock(sounds.snap);
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
        finish();
        return;
      }
      drawContent(snappedAt - start);
      // Turn every lit pixel of the card into a grain of dust.
      const data = c.getImageData(0, 0, content.width, content.height).data;
      const step = Math.max(2, Math.round(2.5 * dpr));
      grains = [];
      for (let y = 0; y < content.height; y += step) {
        for (let x = 0; x < content.width; x += step) {
          const i = (y * content.width + x) * 4;
          if (data[i + 3] < 90) continue;
          const px = x / dpr;
          const py = y / dpr;
          grains.push({
            x: px,
            y: py,
            c: `rgb(${data[i]},${data[i + 1]},${data[i + 2]})`,
            delay: (px / w) * 700 + Math.random() * 650,
            vx: 0.6 + Math.random() * 2.2,
            vy: -0.3 - Math.random() * 1.1,
            ph: Math.random() * 6.28,
            s: (step / dpr) * (0.8 + Math.random() * 0.5),
          });
        }
      }
    };

    const frame = (now) => {
      const t = now - start;
      g.clearRect(0, 0, w, h);
      if (!snappedAt) {
        g.fillStyle = BG;
        g.fillRect(0, 0, w, h);
        const v = g.createRadialGradient(w / 2, h * 0.45, 0, w / 2, h * 0.45, Math.max(w, h) * 0.6);
        v.addColorStop(0, '#10201f');
        v.addColorStop(1, '#050c0d00');
        g.fillStyle = v;
        g.fillRect(0, 0, w, h);
        drawContent(t);
        g.drawImage(content, 0, 0, w, h);
        drawPrompt(t);
        STONES.forEach((_, i) => {
          if (t > 200 + i * IGNITE && !lit.has(i)) {
            lit.add(i);
            sounds.stone(i);
          }
        });
        if (t > AUTO_SNAP) snap();
        raf = requestAnimationFrame(frame);
        return;
      }
      const age = now - snappedAt;
      // flash, then the backdrop thins out to reveal the realm
      const bgA = Math.max(0, 1 - age / 1300);
      g.fillStyle = `rgba(5,12,13,${bgA})`;
      g.fillRect(0, 0, w, h);
      if (age < 110) {
        g.fillStyle = `rgba(255,255,255,${0.35 * (1 - age / 110)})`;
        g.fillRect(0, 0, w, h);
      }
      let alive = 0;
      const life = 2200;
      for (const p of grains ?? []) {
        const k = age - p.delay;
        if (k > life) continue;
        alive++;
        g.fillStyle = p.c;
        if (k <= 0) {
          g.globalAlpha = 1;
          g.fillRect(p.x, p.y, p.s, p.s);
          continue;
        }
        const q = k / 16;
        g.globalAlpha = Math.max(0, 1 - k / life);
        g.fillRect(p.x + p.vx * q + Math.sin(p.ph + k / 240) * 4, p.y + p.vy * q - (k / 1000) ** 2 * 26, p.s, p.s);
      }
      g.globalAlpha = 1;
      if (alive || bgA > 0) raf = requestAnimationFrame(frame);
      else finish();
    };
    raf = requestAnimationFrame(frame);

    const onKey = (e) => {
      if (e.key === 'Tab') return;
      e.preventDefault();
      snap();
    };
    addEventListener('keydown', onKey);
    canvas.addEventListener('pointerdown', snap);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener('resize', size);
      removeEventListener('keydown', onKey);
      canvas.removeEventListener('pointerdown', snap);
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  return (
    <canvas
      ref={ref}
      role="button"
      tabIndex={0}
      aria-label="Snap to enter EndGame"
      className="fixed inset-0 z-[60] h-full w-full cursor-pointer"
    />
  );
}
