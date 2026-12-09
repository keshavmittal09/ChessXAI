import { useEffect, useRef } from 'react';
import { drawPiece } from '@/lib/pieceArt';

/**
 * Landing-page world: a perspective chessboard road that the camera travels down as the page
 * scrolls, monumental gates, falling stone pieces, and the Oracle (AI) rising in chapter three.
 * `levelRef.current` (1..8) brightens the Oracle's eye; `onProgress(p)` reports scroll 0..1.
 */
export default function JourneyCanvas({ levelRef, onProgress, oracleActive, onImpact }) {
  const ref = useRef(null);
  const cb = useRef({ onProgress, oracleActive, onImpact });
  useEffect(() => {
    cb.current = { onProgress, oracleActive, onImpact };
  });

  useEffect(() => {
    const c = ref.current;
    const g = c.getContext('2d');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let W = 0;
    let H = 0;
    let s = 0;
    let m = 0;
    let mx = 0;
    let last = 0;
    let shake = 0;
    let bossStart = -1;
    let bossSeen = false;
    let raf = 0;
    const debris = [];
    const waves = [];
    const pieces = Array.from({ length: 80 }, (_, i) => ({
      x: (i % 2 ? 1 : -1) * (3 + Math.random() * 7),
      z: 15 + i * 7,
      h: 2 + Math.random() * 4,
      type: 'pnbrqk'[i % 6],
      fall: i % 5 === 2,
      float: i % 7 === 3,
      hit: false,
      seed: i * 1.618,
    }));
    // The six stones, scattered across the sky; they gather around the moon by the final chapter.
    const STONES = [
      ['#4f8dff', 0.1, 0.13],
      ['#ffd23f', 0.27, 0.07],
      ['#ff4d5e', 0.44, 0.17],
      ['#a65cff', 0.6, 0.06],
      ['#3ddc84', 0.93, 0.1],
      ['#ff9a3c', 0.34, 0.28],
    ];
    const PORTAL_Z = 172; // a sling-ring portal over the road, crossed during chapter two
    const clamp = (v) => Math.max(0, Math.min(1, v));
    const dust = Array.from({ length: 130 }, () => [Math.random(), Math.random(), Math.random()]);

    const resize = () => {
      W = innerWidth;
      H = innerHeight;
      const d = Math.min(devicePixelRatio || 1, 1.5);
      c.width = Math.round(W * d);
      c.height = Math.round(H * d);
      g.setTransform(d, 0, 0, d, 0, 0);
    };
    const onMove = (e) => (mx = (e.clientX / W - 0.5) * 100);
    const poly = (a, col) => {
      g.beginPath();
      a.forEach((v, i) => (i ? g.lineTo(...v) : g.moveTo(...v)));
      g.closePath();
      g.fillStyle = col;
      g.fill();
    };

    function frame(t) {
      raf = requestAnimationFrame(frame);
      if (document.hidden) return;
      const level = levelRef?.current ?? 4;
      const scrollMax = Math.max(1, document.documentElement.scrollHeight - H);
      const journey = scrollY / scrollMax;
      cb.current.onProgress?.(journey);
      s += (journey * 450 - s) * (reduced ? 1 : 0.075);
      m += (mx - m) * 0.05;
      const dt = Math.min(40, t - last || 16);
      last = t;
      shake *= 0.91;
      const horizon = H * (0.43 + 0.085 * Math.sin(s * 0.035)) + (!reduced ? Math.sin(t * 0.09) * shake : 0);
      const cx = W * 0.56 + m + W * 0.075 * Math.sin(s * 0.026) + (!reduced ? Math.cos(t * 0.12) * shake : 0);
      const sky = g.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#101d24');
      sky.addColorStop(0.43, '#507a70');
      sky.addColorStop(0.65, '#24483f');
      sky.addColorStop(1, '#101d24');
      g.fillStyle = sky;
      g.fillRect(0, 0, W, H);
      const glow = g.createRadialGradient(cx, horizon, 0, cx, horizon, W * 0.55);
      glow.addColorStop(0, '#c8e5cf77');
      glow.addColorStop(1, '#101d2400');
      g.fillStyle = glow;
      g.fillRect(0, 0, W, H);
      const f = H * 0.85;
      const flash = reduced ? 0 : Math.pow(Math.max(0, Math.sin(t * 0.00075)), 95);
      g.fillStyle = `rgba(190,240,225,${flash * 0.17})`;
      g.fillRect(0, 0, W, H);
      for (let i = 0; i < 6; i++) {
        const a = cx + Math.sin(t * 0.00016 + i) * W * 0.55;
        poly([[a - W * 0.04, 0], [a + W * 0.025, 0], [cx + W * 0.4 + i * 20, H * 0.8], [cx + W * 0.12 + i * 20, H * 0.8]], 'rgba(190,235,215,.025)');
      }
      const p = (x, y, z) => [cx + (x * f) / z, horizon + ((3 - y) * f) / z];

      // Moon and layered mountains.
      const tt = reduced ? 0 : t;
      const moonX = W * 0.77 + m * 0.12;
      const moonY = H * 0.19;
      const moonR = Math.min(W, H) * 0.055;
      g.fillStyle = '#d7efe0';
      g.beginPath();
      g.arc(moonX, moonY, moonR, 0, 7);
      g.fill();
      const gather = (() => {
        const k = clamp((journey - 0.74) / 0.2);
        return k * k * (3 - 2 * k);
      })();
      if (gather > 0) {
        g.strokeStyle = `rgba(255,230,180,${gather * 0.28})`;
        g.lineWidth = 1.2;
        g.beginPath();
        g.arc(moonX, moonY, moonR * 1.5, Math.PI * 1.1, Math.PI * 1.9);
        g.stroke();
      }
      const unit = Math.min(W, H) / 800;
      STONES.forEach(([col, hx, hy], i) => {
        const sx = hx * W + Math.sin(tt * 0.00021 + i * 1.3) * W * 0.012 + m * 0.08;
        const sy = hy * H + Math.cos(tt * 0.00017 + i) * H * 0.01;
        const a = Math.PI * (1.1 + i * 0.16);
        const x = sx + (moonX + Math.cos(a) * moonR * 1.5 - sx) * gather;
        const y = sy + (moonY + Math.sin(a) * moonR * 1.5 - sy) * gather;
        const r = (3.6 + gather * 1.4) * Math.max(0.85, unit);
        const tw = 0.8 + 0.2 * Math.sin(tt * 0.002 + i * 1.7);
        const halo = g.createRadialGradient(x, y, 0, x, y, r * 7);
        halo.addColorStop(0, col + 'cc');
        halo.addColorStop(1, col + '00');
        g.globalAlpha = tw;
        g.fillStyle = halo;
        g.fillRect(x - r * 7, y - r * 7, r * 14, r * 14);
        g.fillStyle = '#ffffff';
        g.beginPath();
        g.arc(x, y, r * 0.55, 0, 7);
        g.fill();
        g.fillStyle = col;
        g.beginPath();
        g.arc(x, y, r, 0, 7);
        g.globalAlpha = tw * 0.75;
        g.fill();
        g.globalAlpha = 1;
      });
      for (let layer = 0; layer < 4; layer++) {
        const pts = [[0, horizon + 35]];
        for (let j = 0; j <= 30; j++) {
          const x = (j * W) / 30;
          pts.push([x, horizon - H * (0.09 + layer * 0.035) * (0.5 + 0.5 * Math.sin(j * 1.7 + layer * 3)) + Math.sin(j * 0.67 + layer) * H * 0.035]);
        }
        pts.push([W, horizon + 35]);
        poly(pts, ['#54796f', '#3e625b', '#2e514a', '#203f3b'][layer]);
      }
      // The board road.
      for (let j = 65; j >= 0; j--) {
        const z = j * 2 + 2 - (s % 2);
        if (z < 0.5) continue;
        for (let x = -10; x < 10; x += 2) {
          poly([p(x, 0, z), p(x + 2, 0, z), p(x + 2, 0, z + 2), p(x, 0, z + 2)], (x / 2 + j + Math.floor(s / 2)) % 2 === 0 ? '#73998d' : '#24483f');
        }
      }
      // Gates overhead.
      for (let i = 8; i >= 0; i--) {
        const z = 35 + i * 55 - s;
        if (z < 3 || z > 125) continue;
        for (const side of [-1, 1]) {
          const x = side * 7;
          poly([p(x - 1, 0, z), p(x + 1, 0, z), p(x + 1, 10, z), p(x - 1, 10, z)], '#355c53');
          poly([p(x + 1, 0, z), p(x + 1, 0, z + 2), p(x + 1, 10, z + 2), p(x + 1, 10, z)], '#183c38');
        }
        poly([p(-8, 9, z), p(8, 9, z), p(8, 11, z), p(-8, 11, z)], '#527c70');
        g.strokeStyle = '#b8efcf88';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(...p(-7, 9.1, z));
        g.lineTo(...p(7, 9.1, z));
        g.stroke();
      }
      // A sling-ring portal of sparks hanging over the road.
      const pz = PORTAL_Z - s;
      if (pz > 3 && pz < 118) {
        const [px, py] = p(0, 5.2, pz);
        const r = (4.6 * f) / pz;
        g.save();
        g.globalAlpha = clamp(Math.min((118 - pz) / 30, (pz - 4) / 8));
        g.globalCompositeOperation = 'lighter';
        const inner = g.createRadialGradient(px, py, r * 0.2, px, py, r * 1.05);
        inner.addColorStop(0, 'rgba(255,150,60,0.02)');
        inner.addColorStop(0.85, 'rgba(255,140,40,0.10)');
        inner.addColorStop(1, 'rgba(255,140,40,0)');
        g.fillStyle = inner;
        g.fillRect(px - r * 1.1, py - r * 1.1, r * 2.2, r * 2.2);
        const dot = Math.max(1.3, r * 0.02);
        const SPARK = ['#ffe2a0', '#ffa23a', '#ff6a14'];
        for (let n = 0; n < 260; n++) {
          const ang = (n / 260) * Math.PI * 2 + tt * 0.0013 * (n % 2 ? 1 : 0.8);
          const rr = r * (1 + Math.sin(n * 12.9 + tt * 0.012) * 0.025);
          g.fillStyle = SPARK[n % 3];
          const d = dot * (0.7 + (n % 3) * 0.35);
          g.fillRect(px + Math.cos(ang) * rr - d / 2, py + Math.sin(ang) * rr - d / 2, d, d);
        }
        if (!reduced) {
          for (let n = 0; n < 60; n++) {
            const a = n * 0.105 + t * 0.0013;
            const u = (t * 0.0012 + n * 0.137) % 1;
            const ox = Math.cos(a) * r;
            const oy = Math.sin(a) * r;
            g.globalAlpha = clamp(Math.min((118 - pz) / 30, (pz - 4) / 8)) * (1 - u);
            g.fillStyle = SPARK[n % 3];
            g.fillRect(px + ox - Math.sin(a) * u * r * 0.4, py + oy + Math.cos(a) * u * r * 0.4 + u * u * r * 0.25, dot, dot);
          }
        }
        g.restore();
      }
      // Stone pieces lining the road.
      for (let idx = pieces.length - 1; idx >= 0; idx--) {
        const a = pieces[idx];
        const z = a.z - s;
        if (z < 1 || z > 110) continue;
        const progress = Math.max(0, Math.min(1, (43 - z) / 30));
        const fall = a.fall && !reduced ? progress * progress : 0;
        const lift = a.float && !reduced ? 1.5 + Math.sin(t * 0.0015 + a.seed) * 0.8 : 0;
        const [x, y] = p(a.x, 0, z);
        const k = f / z;
        if (a.fall && progress >= 0.95 && !a.hit && !reduced) {
          a.hit = true;
          cb.current.onImpact?.();
          shake = 8;
          waves.push({ x, y, r: 0, life: 1 });
          for (let n = 0; n < 35; n++) debris.push({ x, y, vx: (Math.random() - 0.5) * 13, vy: -Math.random() * 8, life: 1, r: 1 + Math.random() * 5 });
        }
        if (progress < 0.3) a.hit = false;
        const h = a.h * k;
        const w = h * 0.3;
        g.save();
        g.translate(x, y - lift * k);
        g.rotate((a.x > 0 ? 1 : -1) * fall * 1.43 + (a.float && !reduced ? Math.sin(t * 0.001 + a.seed) * 0.13 : 0));
        // Fade in from the distance, and out again as a piece passes the camera, so nothing huge covers the text.
        g.globalAlpha = Math.max(0, Math.min(1, (110 - z) / 24, (z - 5) / 9));
        g.fillStyle = '#101d2466';
        g.beginPath();
        g.ellipse(0, 0, w * 1.6, w * 0.35, 0, 0, 7);
        g.fill();
        drawPiece(g, a.type, h, (pg) => {
          const m = pg.createLinearGradient(5, 0, 45, 0);
          m.addColorStop(0, '#122a2c');
          m.addColorStop(0.22, '#426c64');
          m.addColorStop(0.42, '#dcebe0');
          m.addColorStop(0.55, '#a5c7b8');
          m.addColorStop(0.78, '#537d70');
          m.addColorStop(1, '#24483f');
          return m;
        }, { shine: 'rgba(217,238,226,0.35)', stroke: '#d9eee27a' });
        g.restore();
      }
      // The Oracle rises from a luminous rift during chapter three.
      const zone = journey > 0.48 && journey < 0.82;
      if (zone && !bossSeen) {
        bossSeen = true;
        bossStart = t;
      }
      if (!zone) bossSeen = false;
      cb.current.oracleActive?.(zone);
      if (zone) {
        const age = Math.max(0, t - bossStart);
        const rise = reduced ? 1 : Math.min(1, age / 1900);
        const ease = 1 - Math.pow(1 - rise, 3);
        const bx = W * (W < 600 ? 0.67 : 0.3) + m * 0.35;
        const by = H * 0.84;
        const hh = Math.min(H * 0.72, W * 0.65);
        const ww = hh * 0.55;
        const aura = g.createRadialGradient(bx, by - hh * 0.48, 0, bx, by - hh * 0.48, hh * 0.85);
        aura.addColorStop(0, 'rgba(160,255,218,.27)');
        aura.addColorStop(1, 'rgba(20,70,65,0)');
        g.fillStyle = aura;
        g.fillRect(0, 0, W, H);
        g.save();
        g.translate(bx, by);
        g.strokeStyle = '#a6f6d8';
        g.shadowColor = '#78fbd2';
        g.shadowBlur = 18;
        for (let j = 0; j < 3; j++) {
          g.globalAlpha = 0.35 * (1 - j * 0.18);
          g.beginPath();
          g.ellipse(0, 0, ww * (1.1 + j * 0.25), ww * (0.17 + j * 0.04), 0, 0, 7);
          g.stroke();
        }
        g.restore();
        // A sorcerer's mandala turning slowly behind the Oracle.
        g.save();
        g.translate(bx, by - hh * 0.56);
        g.globalAlpha = 0.5 * ease;
        g.strokeStyle = '#ffb35c';
        g.shadowColor = '#ff8a2a';
        g.shadowBlur = 10;
        g.lineWidth = 1.2;
        const R = hh * 0.44;
        g.rotate(tt * 0.00018);
        for (const k of [1, 0.84, 0.52]) {
          g.beginPath();
          g.arc(0, 0, R * k, 0, 7);
          g.stroke();
        }
        g.beginPath();
        for (let k = 0; k < 60; k++) {
          const a = (k / 60) * Math.PI * 2;
          g.moveTo(Math.cos(a) * R * 0.88, Math.sin(a) * R * 0.88);
          g.lineTo(Math.cos(a) * R * (k % 5 ? 0.95 : 0.99), Math.sin(a) * R * (k % 5 ? 0.95 : 0.99));
        }
        g.stroke();
        g.rotate(-tt * 0.00045);
        for (const off of [0, Math.PI / 4]) {
          g.beginPath();
          for (let k = 0; k < 4; k++) {
            const a = off + (k / 4) * Math.PI * 2;
            g[k ? 'lineTo' : 'moveTo'](Math.cos(a) * R * 0.8, Math.sin(a) * R * 0.8);
          }
          g.closePath();
          g.stroke();
        }
        g.restore();
        g.save();
        g.translate(bx, by + (1 - ease) * hh * 0.8);
        g.scale(hh, hh);
        g.globalAlpha = ease;
        drawPiece(g, 'n', 1, (pg) => {
          const m = pg.createLinearGradient(6, 45, 44, 8);
          m.addColorStop(0, '#102b2d');
          m.addColorStop(0.4, '#73998d');
          m.addColorStop(0.6, '#c0ded0');
          m.addColorStop(1, '#24483f');
          return m;
        }, { shine: 'rgba(205,250,230,0.3)', stroke: '#b9d8ce88' });
        // The Oracle's eye (Merida knight's eye sits at about x 15.5, y 17.6 of its 50-unit box).
        // The eye burns Time-stone green.
        g.shadowColor = '#3ddc84';
        g.shadowBlur = level * 3;
        g.fillStyle = '#7dffb0';
        g.beginPath();
        g.ellipse((15.5 - 25) / 41, (17.6 - 45) / 41, 0.022 + level * 0.002, 0.011, -0.5, 0, 7);
        g.fill();
        g.shadowBlur = 0;
        g.restore();
        if (!reduced) {
          g.fillStyle = '#b9ffdc99';
          for (let j = 0; j < 28; j++) {
            const a = t * 0.001 * (0.4 + level * 0.05) + j * 2.4;
            const rad = ww * (0.7 + (j % 5) * 0.13);
            g.beginPath();
            g.arc(bx + Math.cos(a) * rad, by - hh * ((j * 0.071 + t * 0.00012) % 1), 1.5 + (j % 3), 0, 7);
            g.fill();
          }
        }
        if (age > 1700 && age < 1950 && !reduced) shake = Math.max(shake, 4);
      }
      // Shockwaves, debris, fog and dust.
      for (let i = waves.length - 1; i >= 0; i--) {
        const a = waves[i];
        a.r += dt * 0.24;
        a.life -= dt * 0.0012;
        if (a.life <= 0) {
          waves.splice(i, 1);
          continue;
        }
        g.strokeStyle = `rgba(190,255,225,${a.life * 0.6})`;
        g.lineWidth = 2;
        g.beginPath();
        g.ellipse(a.x, a.y, a.r * 2, a.r * 0.45, 0, 0, 7);
        g.stroke();
      }
      for (let i = debris.length - 1; i >= 0; i--) {
        const d = debris[i];
        d.x += (d.vx * dt) / 16;
        d.y += (d.vy * dt) / 16;
        d.vy += (0.25 * dt) / 16;
        d.life -= (0.012 * dt) / 16;
        if (d.life <= 0) {
          debris.splice(i, 1);
          continue;
        }
        g.fillStyle = `rgba(190,215,195,${d.life * 0.65})`;
        g.fillRect(d.x, d.y, d.r, d.r);
      }
      for (const [x, y, r] of dust) {
        const xx = (x * W + Math.sin(t * 0.0003 + y * 20) * 40 + m * 0.4 + W) % W;
        const yy = (y * H + (reduced ? 0 : t * 0.008) * (r + 0.2)) % H;
        g.fillStyle = `rgba(200,235,220,${r * 0.5})`;
        g.beginPath();
        g.arc(xx, yy, 1 + r * 2, 0, 7);
        g.fill();
      }
    }

    resize();
    addEventListener('resize', resize);
    addEventListener('pointermove', onMove);
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener('resize', resize);
      removeEventListener('pointermove', onMove);
    };
  }, [levelRef]);

  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 h-full w-full" />;
}
