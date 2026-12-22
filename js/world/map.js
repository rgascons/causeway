// Builds a map: the path, its gates, shrines, obstacles and the boss arena.
import { clamp, hyp, pick, R, rr, TAU } from '../core.js';
import { TUNE } from '../tuning.js';
import { BOSS } from '../enemies/boss.js';

export function segPt(ax, ay, bx, by, x, y) {
  const dx = bx - ax;
  const dy = by - ay;
  const l = dx * dx + dy * dy;
  const t = l ? clamp(((x - ax) * dx + (y - ay) * dy) / l, 0, 1) : 0;
  return [ax + dx * t, ay + dy * t, t];
}
export const CELL = 50;

// end = the act's last map: it finishes in the boss arena
export function makeMap(camp, T, end) {
  const P = camp ? [[0, 0], [330, -330], [800, -800]] : [[0, 0]];
  const SEG = camp ? 2 : TUNE.segs;
  const B = T.bend || [.5, .95];
  const wd = camp ? 195 : T.wd;
  const stops = [];
  for (let i = 2; i < SEG; i += 3) {
    stops.push(i);
  }
  let s = R() < .5 ? 1 : -1;
  if (!camp) {
    for (let i = 0; i < SEG; i++) {
      const fin = end && i == SEG - 1;
      const a = -Math.PI / 4 + s * (fin ? .2 : rr(...B));
      const l = fin ? 1050 : rr(820, 960);
      const q = P[P.length - 1];
      P.push([q[0] + Math.cos(a) * l, q[1] + Math.sin(a) * l]);
      if (i % 2 || R() < .75 || B[0] > .8) {
        s = -s;
      }
    }
  }
  const sh = [], gates = [], shrines = [], cum = [0];
  for (let i = 0; i < SEG; i++) {
    sh.push([...P[i], ...P[i + 1], wd]);
    cum.push(cum[i] + hyp(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]));
  }
  P.forEach((p, i) => sh.push([p[0], p[1], p[0], p[1], camp ? [150, 350, 150][i] : end && i == SEG ? BOSS.R : i % 3 == 0 ? wd + 105 : wd + 45]));
  (camp ? [] : stops).forEach((i, n) => {
    const a = P[i];
    const b = P[i + 1];
    const l = hyp(b[0] - a[0], b[1] - a[1]);
    const dx = (b[0] - a[0]) / l;
    const dy = (b[1] - a[1]) / l;
    const boss = end && i == SEG - 1;
    const t = boss ? (l - BOSS.R - 45) / l : .62;
    gates.push({
      x: a[0] + dx * l * t, y: a[1] + dy * l * t, dx, dy, nx: -dy, ny: dx, h: wd + 10, open: !!boss, boss, rise: boss ? 0 : 1, at: (cum[i] + l * t), gx: a[0] + dx * (l * t - 190), gy: a[1] + dy * (l * t - 190), n
    });
  });
  (camp ? [] : stops.map((q, i) => i ? q - 1 : q)).forEach(i => {
    const p = P[i], m = [(P[i - 1][0] + P[i + 1][0]) / 2, (P[i - 1][1] + P[i + 1][1]) / 2];
    let dx = p[0] - m[0], dy = p[1] - m[1], l = hyp(dx, dy);
    if (l < 40) {
      dx = -(P[i + 1][1] - p[1]);
      dy = P[i + 1][0] - p[0];
      l = hyp(dx, dy);
    }
    dx /= l;
    dy /= l;
    const x = p[0] + dx * (wd + 275), y = p[1] + dy * (wd + 275);
    sh.push([p[0], p[1], x, y, 95], [x, y, x, y, 165]);
    shrines.push({ x, y, ch: 0, used: false });
  });
  const M = { P, sh, gates, shrines, cum, len: cum[SEG], obs: [], deco: [], exit: P[SEG] };
  if (end) {
    const [x, y] = P[SEG], a = Math.atan2(y - P[SEG - 1][1], x - P[SEG - 1][0]);
    M.arena = { x, y, r: BOSS.R };
    for (const q of [.25, .75, 1.25, 1.75]) {
      M.obs.push({ x: x + Math.cos(a + q * Math.PI) * 255, y: y + Math.sin(a + q * Math.PI) * 255, r: 26, k: 'column', pillar: true });
    }
  }
  const sdf = (x, y) => {
    let b = 1e9;
    for (const q of sh) {
      const c = segPt(q[0], q[1], q[2], q[3], x, y), d = hyp(x - c[0], y - c[1]) - q[4];
      if (d < b) {
        b = d;
      }
    }
    return b;
  };
  M.sdf = sdf;
  if (camp) {
    M.camp = true;
    M.stations = [{ k: 'pool', x: 180, y: -375, r: 78 }, { k: 'shop', x: 345, y: -540, r: 84 }];
    M.obs.push({ x: 425, y: -235, r: 26, k: 'fire' }, { x: 318, y: -578, r: 40, k: 'stall' }, { x: 215, y: -150, r: 22, k: 'log' }, { x: 560, y: -330, r: 22, k: 'log' });
  } else {
    for (let i = 1; i < SEG; i++) {
      for (let n = 0; n < T.on; n++) {
        const p = P[i];
        const a = R() * TAU;
        const d = rr(110, wd - 5);
        const x = p[0] + Math.cos(a) * d;
        const y = p[1] + Math.sin(a) * d;
        if (gates.every(g => hyp(g.x - x, g.y - y) > 260) && M.obs.every(o => hyp(o.x - x, o.y - y) > 120) && shrines.every(o => {
          const c = segPt(p[0], p[1], o.x, o.y, x, y);
          return hyp(c[0] - x, c[1] - y) > 90;
        })) {
          M.obs.push({ x, y, r: 26, k: pick(T.obs) });
        }
      }
    }
  }
  if (T.nave) {
    for (let i = 1; i < SEG; i++) {
      for (const t of [.3, .5, .7]) {
        for (const q of [-1, 1]) {
          const a = P[i];
          const b = P[i + 1];
          const l = hyp(b[0] - a[0], b[1] - a[1]);
          const x = a[0] + (b[0] - a[0]) * t - (b[1] - a[1]) / l * 118 * q;
          const y = a[1] + (b[1] - a[1]) * t + (b[0] - a[0]) / l * 118 * q;
          if (gates.every(g => hyp(g.x - x, g.y - y) > 250) && M.obs.every(o => hyp(o.x - x, o.y - y) > 110)) {
            M.obs.push({ x, y, r: 26, k: 'column' });
          }
        }
      }
    }
  }
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const q of sh) {
    x0 = Math.min(x0, q[0] - q[4], q[2] - q[4]);
    x1 = Math.max(x1, q[0] + q[4], q[2] + q[4]);
    y0 = Math.min(y0, q[1] - q[4], q[3] - q[4]);
    y1 = Math.max(y1, q[1] + q[4], q[3] + q[4]);
  }
  M.x0 = x0 - CELL;
  M.y0 = y0 - CELL;
  M.w = Math.ceil((x1 - x0) / CELL) + 3;
  M.hh = Math.ceil((y1 - y0) / CELL) + 3;
  const N = M.w * M.hh;
  M.walk = new Uint8Array(N);
  M.gate = new Int8Array(N).fill(-1);
  M.dist = new Int16Array(N);
  M.q = new Int32Array(N);
  M.qn = 0;
  for (let j = 0; j < M.hh; j++) {
    for (let i = 0; i < M.w; i++) {
      const x = M.x0 + (i + .5) * CELL, y = M.y0 + (j + .5) * CELL, k = j * M.w + i;
      if (sdf(x, y) < -14 && M.obs.every(o => hyp(o.x - x, o.y - y) > 36)) {
        M.walk[k] = 1;
      }
      gates.forEach((g, n) => {
        if (Math.abs((x - g.x) * g.nx + (y - g.y) * g.ny) < g.h + 30 && Math.abs((x - g.x) * g.dx + (y - g.y) * g.dy) < 38) {
          M.gate[k] = n;
        }
      });
    }
  }
  for (let n = 0; n < 1200 && M.deco.length < (camp ? 55 : 210); n++) {
    const p = pick(P), x = p[0] + rr(-900, 900), y = p[1] + rr(-900, 900), d = sdf(x, y);
    if (d < 45 || d > 520) continue;
    const tall = d > 70 && sdf(x - 120, y - 120) > 20 && sdf(x - 60, y - 60) > 20 && R() < .4;
    M.deco.push({ x, y, k: tall ? pick(T.tall) : 'pad', s: rr(.7, 1.3) });
  }
  return M;
}
