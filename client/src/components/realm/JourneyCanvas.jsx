import { useEffect, useRef } from 'react';

/**
 * Landing-page world: a perspective chessboard road that the camera travels down as the page
 * scrolls, monumental gates, falling stone pieces, and the Oracle (AI) rising in chapter three.
 * `levelRef.current` (1..8) brightens the Oracle's eye; `onProgress(p)` reports scroll 0..1.
 */
export default function JourneyCanvas({ levelRef, onProgress, oracleActive }) {
  const ref = useRef(null);
  const cb = useRef({ onProgress, oracleActive });
  useEffect(() => {
    cb.current = { onProgress, oracleActive };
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
      type: i % 3,
      fall: i % 5 === 2,
      float: i % 7 === 3,
      hit: false,
      seed: i * 1.618,
    }));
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
      g.fillStyle = '#d7efe0';
      g.beginPath();
      g.arc(W * 0.77 + m * 0.12, H * 0.19, Math.min(W, H) * 0.055, 0, 7);
      g.fill();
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
          shake = 8;
          waves.push({ x, y, r: 0, life: 1 });
          for (let n = 0; n < 35; n++) debris.push({ x, y, vx: (Math.random() - 0.5) * 13, vy: -Math.random() * 8, life: 1, r: 1 + Math.random() * 5 });
        }
        if (progress < 0.3) a.hit = false;
        const h = a.h * k;
        const w = h * 0.27;
        g.save();
        g.translate(x, y - lift * k);
        g.rotate((a.x > 0 ? 1 : -1) * fall * 1.43 + (a.float && !reduced ? Math.sin(t * 0.001 + a.seed) * 0.13 : 0));
        g.globalAlpha = Math.min(1, (110 - z) / 24);
        g.fillStyle = '#101d2466';
        g.beginPath();
        g.ellipse(0, 0, w * 1.6, w * 0.35, 0, 0, 7);
        g.fill();
        const grad = g.createLinearGradient(-w, 0, w, 0);
        grad.addColorStop(0, '#122a2c');
        grad.addColorStop(0.19, '#426c64');
        grad.addColorStop(0.36, '#dcebe0');
        grad.addColorStop(0.48, '#a5c7b8');
        grad.addColorStop(0.72, '#537d70');
        grad.addColorStop(1, '#24483f');
        g.fillStyle = grad;
        g.beginPath();
        g.moveTo(-w, 0);
        g.lineTo(-w, -h * 0.12);
        g.bezierCurveTo(-w, -h * 0.23, -w * 0.25, -h * 0.22, -w * 0.35, -h * 0.64);
        g.lineTo(-w * 0.65, -h * 0.69);
        g.lineTo(w * 0.65, -h * 0.69);
        g.lineTo(w * 0.35, -h * 0.64);
        g.bezierCurveTo(w * 0.25, -h * 0.22, w, -h * 0.23, w, -h * 0.12);
        g.lineTo(w, 0);
        g.closePath();
        g.fill();
        g.strokeStyle = '#d9eee29c';
        g.lineWidth = Math.max(0.65, w * 0.018);
        g.stroke();
        g.beginPath();
        g.ellipse(0, -h * 0.79, w * 0.63, w * 0.63, 0, 0, 7);
        g.fill();
        g.stroke();
        if (a.type === 1) {
          g.fillRect(-w * 0.15, -h, w * 0.3, h * 0.25);
          g.fillRect(-w * 0.48, -h * 0.93, w * 0.96, w * 0.18);
        }
        if (a.type === 2) {
          g.fillRect(-w * 0.7, -h * 0.95, w * 1.4, h * 0.18);
          for (let j = -1; j <= 1; j++) g.fillRect(j * w * 0.48 - w * 0.13, -h * 1.02, w * 0.26, h * 0.15);
        }
        g.strokeStyle = '#d5eee2a0';
        g.lineWidth = Math.max(1, w * 0.035);
        for (let j = 0; j < 3; j++) {
          g.beginPath();
          g.ellipse(0, -h * (0.06 + j * 0.035), w * (1 - j * 0.07), w * 0.14, 0, 0, Math.PI);
          g.stroke();
        }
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
        g.save();
        g.translate(bx, by + (1 - ease) * hh * 0.8);
        g.scale(hh, hh);
        g.globalAlpha = ease;
        const stone = g.createLinearGradient(-0.32, 0, 0.32, -0.7);
        stone.addColorStop(0, '#102b2d');
        stone.addColorStop(0.4, '#73998d');
        stone.addColorStop(0.58, '#c0ded0');
        stone.addColorStop(1, '#24483f');
        g.fillStyle = stone;
        g.beginPath();
        g.moveTo(-0.31, 0);
        g.lineTo(-0.31, -0.09);
        g.quadraticCurveTo(-0.25, -0.15, -0.14, -0.16);
        g.lineTo(-0.1, -0.23);
        g.lineTo(-0.22, -0.27);
        g.quadraticCurveTo(-0.3, -0.53, -0.14, -0.76);
        g.lineTo(-0.11, -0.94);
        g.lineTo(0.02, -0.82);
        g.lineTo(0.13, -0.91);
        g.lineTo(0.16, -0.77);
        g.quadraticCurveTo(0.22, -0.7, 0.25, -0.61);
        g.lineTo(0.34, -0.48);
        g.lineTo(0.29, -0.4);
        g.lineTo(0.14, -0.42);
        g.lineTo(0.02, -0.51);
        g.quadraticCurveTo(-0.02, -0.34, 0.14, -0.23);
        g.lineTo(0.22, -0.15);
        g.lineTo(0.31, -0.09);
        g.lineTo(0.31, 0);
        g.closePath();
        g.fill();
        g.strokeStyle = '#b9d8ce88';
        g.lineWidth = 0.004;
        g.stroke();
        g.strokeStyle = '#24483f';
        for (let j = 0; j < 5; j++) {
          g.beginPath();
          g.moveTo(-0.14 + j * 0.025, -0.77 + j * 0.025);
          g.quadraticCurveTo(-0.26 + j * 0.025, -0.58, -0.19 + j * 0.025, -0.35);
          g.stroke();
        }
        g.shadowColor = '#a4ffe0';
        g.shadowBlur = level * 3;
        g.fillStyle = '#c5ffe8';
        g.beginPath();
        g.ellipse(0.13, -0.66, 0.025 + level * 0.002, 0.012, -0.2, 0, 7);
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
