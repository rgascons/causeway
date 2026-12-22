// Moving around a map: what is walkable, the way to the player, and progress.
import { hyp } from '../core.js';
import { S } from '../state.js';
import { CELL, segPt } from './map.js';

export const cellOf = (x, y) => {
  const M = S.map, i = Math.floor((x - M.x0) / CELL), j = Math.floor((y - M.y0) / CELL);
  return i < 0 || j < 0 || i >= M.w || j >= M.hh ? -1 : j * M.w + i;
};
export const okCell = k => k >= 0 && S.map.walk[k] && (S.map.gate[k] < 0 || S.map.gates[S.map.gate[k]].open);

export function flow() {
  const M = S.map, d = M.dist, q = M.q, w = M.w;
  d.fill(-1);
  let s = cellOf(S.p.x, S.p.y);
  if (!okCell(s)) {
    const o = [1, -1, w, -w, w + 1, w - 1, -w + 1, -w - 1].map(v => s + v).find(okCell);
    if (o === undefined) return;
    s = o;
  }
  let a = 0, b = 0;
  q[b++] = s;
  d[s] = 0;
  while (a < b) {
    const c = q[a++], n = d[c] + 1;
    if (n > 90) break;
    for (const v of [1, -1, w, -w]) {
      const k = c + v;
      if (d[k] === -1 && okCell(k)) {
        d[k] = n;
        q[b++] = k;
      }
    }
  }
  M.qn = b;
}

export function steer(e) {
  const M = S.map, k = cellOf(e.x, e.y), w = M.w;
  if (k < 0) return null;
  let b = M.dist[k] < 0 ? 999 : M.dist[k], o = null;
  for (let j = -1; j < 2; j++) {
    for (let i = -1; i < 2; i++) {
      if (!i && !j) continue;
      const c = k + j * w + i, d = M.dist[c];
      if (d === undefined || d < 0) continue;
      if (i && j && (M.dist[k + i] < 0 || M.dist[k + j * w] < 0)) continue;
      if (d < b) {
        b = d;
        o = c;
      }
    }
  }
  if (o === null) return null;
  const x = M.x0 + (o % w + .5) * CELL - e.x;
  const y = M.y0 + ((o / w | 0) + .5) * CELL - e.y;
  const l = hyp(x, y) || 1;
  return [x / l, y / l];
}

export function constrain(e, r) {
  const M = S.map;
  for (const o of M.obs) {
    const dx = e.x - o.x, dy = e.y - o.y, m = o.r + r;
    if (dx < m && dx > -m && dy < m && dy > -m) {
      const d = hyp(dx, dy) || .1;
      if (d < m) {
        e.x = o.x + dx / d * m;
        e.y = o.y + dy / d * m;
      }
    }
  }
  for (const g of M.gates) {
    if (!g.open) {
      const u = (e.x - g.x) * g.dx + (e.y - g.y) * g.dy;
      const v = (e.x - g.x) * g.nx + (e.y - g.y) * g.ny;
      const m = 20 + r;
      if (Math.abs(u) < m && Math.abs(v) < g.h + 20) {
        const f = (u < 0 ? -m : m) - u;
        e.x += g.dx * f;
        e.y += g.dy * f;
      }
    }
  }
  const L = e.sh;
  if (L && L.m === M) {
    const c = segPt(L[0], L[1], L[2], L[3], e.x, e.y);
    if (hyp(e.x - c[0], e.y - c[1]) - L[4] <= -r) return;
  }
  let b = 1e9, B = null, C = null;
  for (const q of M.sh) {
    const c = segPt(q[0], q[1], q[2], q[3], e.x, e.y);
    const d = hyp(e.x - c[0], e.y - c[1]) - q[4];
    if (d < b) {
      b = d;
      B = q;
      C = c;
      if (d <= -r) {
        q.m = M;
        e.sh = q;
        return;
      }
    }
  }
  if (b > -r) {
    const d = hyp(e.x - C[0], e.y - C[1]) || 1, m = B[4] - r;
    e.x = C[0] + (e.x - C[0]) / d * m;
    e.y = C[1] + (e.y - C[1]) / d * m;
  }
}

export function progress(x = S.p.x, y = S.p.y) {
  const M = S.map;
  let b = 1e9, o = 0;
  for (let i = 0; i < M.P.length - 1; i++) {
    const a = M.P[i];
    const c = M.P[i + 1];
    const q = segPt(a[0], a[1], c[0], c[1], x, y);
    const d = hyp(x - q[0], y - q[1]);
    if (d < b) {
      b = d;
      o = M.cum[i] + q[2] * (M.cum[i + 1] - M.cum[i]);
    }
  }
  return o / M.len;
}
