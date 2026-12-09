import { useEffect, useRef } from 'react';

// Scene themes: [moon x (0..1), sky mid colour, pillar count, left statue is a knight]
export const SCENES = {
  lobby: [0.25, '#42695b', 7, true],
  ai: [0.25, '#326e60', 5, true],
  game: [0.5, '#285451', 9, true],
  review: [0.65, '#365b68', 12, false],
  watch: [0.5, '#456b79', 0, true],
  leader: [0.5, '#68735a', 11, false],
  profile: [0.72, '#527c68', 5, false],
  admin: [0.5, '#354d59', 13, false],
  puzzles: [0.4, '#3d6a62', 8, true],
};
// Board scenes stay still so nothing competes with the game for attention or CPU.
const STILL = new Set(['game', 'watch', 'review', 'puzzles']);

function statue(g, x, y, s, knight) {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  const grad = g.createLinearGradient(-65, 0, 65, 0);
  grad.addColorStop(0, '#183e3b');
  grad.addColorStop(0.28, '#81b8a6');
  grad.addColorStop(0.48, '#c1e1ce');
  grad.addColorStop(0.7, '#477c70');
  grad.addColorStop(1, '#142e30');
  g.fillStyle = grad;
  g.strokeStyle = '#a8d7c455';
  g.lineWidth = 1;
  const ellipse = (ex, ey, a, b) => {
    g.beginPath();
    g.ellipse(ex, ey, a, b, 0, 0, 7);
    g.fill();
    g.stroke();
  };
  ellipse(0, 0, 78, 18);
  g.fillRect(-70, -25, 140, 24);
  ellipse(0, -25, 70, 14);
  g.beginPath();
  g.moveTo(-55, -32);
  g.bezierCurveTo(-15, -100, -22, -150, -38, -190);
  if (knight) {
    g.lineTo(-65, -205);
    g.lineTo(-85, -235);
    g.lineTo(-48, -258);
    g.lineTo(-28, -305);
    g.lineTo(-10, -273);
    g.bezierCurveTo(65, -265, 75, -140, 44, -35);
  } else {
    for (const [px, py] of [[-50, -220], [-28, -242], [-30, -270], [-9, -270], [-9, -298], [9, -298], [9, -270], [30, -270], [30, -242], [50, -220]]) g.lineTo(px, py);
    g.bezierCurveTo(20, -150, 15, -90, 55, -32);
  }
  g.closePath();
  g.fill();
  g.stroke();
  ellipse(0, -38, 58, 12);
  if (knight) {
    g.fillStyle = '#d6ffce';
    g.shadowColor = '#8effc1';
    g.shadowBlur = 15;
    ellipse(-35, -246, 6, 3);
  }
  g.restore();
}

function poly(g, pts, fill) {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fillStyle = fill;
  g.fill();
}

function draw(g, W, H, scene, t, age, animate) {
  const cfg = SCENES[scene] ?? SCENES.lobby;
  const cx = W * cfg[0];
  const drift = animate ? Math.sin(t * 0.0007) * 8 : 0;
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#07161f');
  sky.addColorStop(0.55, cfg[1]);
  sky.addColorStop(1, '#071b20');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);
  const moon = g.createRadialGradient(cx, H * 0.17, 10, cx, H * 0.17, H * 0.32);
  moon.addColorStop(0, '#d7f4dcaa');
  moon.addColorStop(0.3, '#a4e4ca44');
  moon.addColorStop(1, '#a4e4ca00');
  g.fillStyle = moon;
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#c8e4d5';
  g.beginPath();
  g.arc(cx, H * 0.15, H * 0.045, 0, 7);
  g.fill();
  for (let i = 0; i < 12; i++) {
    const x = (W * i) / 11;
    poly(g, [[x - W * 0.09, H * 0.52], [x, H * (0.2 + 0.1 * Math.sin(i * 5))], [x + W * 0.1, H * 0.52]], '#142f34');
  }
  for (let i = 0; i < cfg[2]; i++) {
    const x = W * (i / Math.max(1, cfg[2] - 1));
    const w = W * 0.035;
    const a = g.createLinearGradient(x - w, 0, x + w, 0);
    a.addColorStop(0, '#102c2d');
    a.addColorStop(0.45, '#628c7c');
    a.addColorStop(1, '#183d39');
    g.fillStyle = a;
    g.fillRect(x - w, H * 0.19, w * 2, H * 0.49);
    g.fillRect(x - w * 1.5, H * 0.18, w * 3, H * 0.035);
    g.fillRect(x - w * 1.5, H * 0.65, w * 3, H * 0.035);
  }
  for (let j = 0; j < 12; j++) {
    const y = H * 0.55 + H * 0.45 * (j / 12) ** 2;
    const yn = H * 0.55 + H * 0.45 * ((j + 1) / 12) ** 2;
    const a = (y - H * 0.5) * 0.45;
    const b = (yn - H * 0.5) * 0.45;
    for (let i = -12; i < 12; i++) {
      poly(g, [[W / 2 + i * a, y], [W / 2 + (i + 1) * a, y], [W / 2 + (i + 1) * b, yn], [W / 2 + i * b, yn]], (i + j) % 2 ? '#254742' : '#42665b');
    }
  }
  // Statues stay fully inside the frame at any viewport (they read as ambience, not cropped art).
  const scale = Math.min(H / 560, W / 1100, 1.35);
  if (scene === 'lobby' || scene === 'ai') {
    const x = W < 700 ? W * 0.5 : W * 0.22;
    const y = H * 0.8 + drift + Math.max(0, 1 - age / 1200) * H * 0.25;
    g.strokeStyle = '#b9ffe155';
    for (let k = 0; k < 3; k++) {
      g.beginPath();
      g.ellipse(x, y - 145 * scale, (100 + k * 35) * scale, (100 + k * 35) * scale, 0, 0, 7);
      g.stroke();
    }
    statue(g, x, y, scale * 1.1, true);
    statue(g, x + 120 * scale, y + 20 * scale, scale * 0.55, false);
  } else {
    statue(g, W * 0.09, H * 0.8 + drift, scale, cfg[3]);
    statue(g, W * 0.91, H * 0.8 - drift, scale, !cfg[3]);
  }
  for (let i = 0; i < 55; i++) {
    const x = (i * 127.3 + (animate ? t * 0.008 : 0)) % W;
    const y = (i * 83.7 + (animate ? t * 0.004 : 0)) % H;
    g.fillStyle = '#c1f4d3' + (i % 2 ? '55' : '99');
    g.beginPath();
    g.arc(x, y, 1 + (i % 3) * 0.5, 0, 7);
    g.fill();
  }
}

/** Full-screen moonlit "realm" behind the app. Cheap: still scenes are drawn once. */
export default function RealmBackdrop({ scene = 'lobby' }) {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    const g = canvas.getContext('2d');
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const still = STILL.has(scene) || reduce;
    const start = performance.now();
    let W = 0;
    let H = 0;
    let raf = 0;
    let lastPaint = 0;

    const size = () => {
      const d = Math.min(devicePixelRatio || 1, 1.5);
      W = innerWidth;
      H = innerHeight;
      canvas.width = Math.round(W * d);
      canvas.height = Math.round(H * d);
      g.setTransform(d, 0, 0, d, 0, 0);
    };
    const paint = (t) => draw(g, W, H, scene, t, reduce ? 9999 : t - start, !still);

    const loop = (t) => {
      raf = requestAnimationFrame(loop);
      if (document.hidden) return;
      const age = t - start;
      // Arrival animation always plays; afterwards still scenes stop, others run at ~30 fps.
      if (still && age > 1300) {
        paint(t);
        cancelAnimationFrame(raf);
        return;
      }
      if (t - lastPaint < 33) return;
      lastPaint = t;
      paint(t);
    };
    const onResize = () => {
      size();
      paint(performance.now());
    };

    size();
    paint(start);
    raf = requestAnimationFrame(loop);
    addEventListener('resize', onResize);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener('resize', onResize);
    };
  }, [scene]);

  return (
    <>
      <canvas ref={ref} aria-hidden="true" className="pointer-events-none fixed inset-0 -z-20 h-full w-full" />
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10" style={{ background: 'linear-gradient(0deg,#08191cd0,#08191c40 60%,#08191c70), radial-gradient(ellipse at 50% 45%,#08191c55,#08191caa 80%)' }} />
    </>
  );
}
