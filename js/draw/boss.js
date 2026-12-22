// The boss's warnings and shockwaves.
import { clamp, cx, TAU } from '../core.js';
import { disc } from './sprites.js';
import { S } from '../state.js';

export function drawBossGround(B, now) {
  const e = B.e, A = S.map.arena;
  if (e && e.act) {
    const a = e.act;
    cx.beginPath();
    cx.moveTo(a.x, a.y);
    cx.arc(a.x, a.y, 330, a.gap - .5, a.gap + .5);
    cx.closePath();
    cx.fillStyle = '#7be0a333';
    cx.fill();
    cx.strokeStyle = '#7be0a3aa';
    cx.lineWidth = 3;
    cx.stroke();
  }
  if (B.line && B.st != 'crash') {
    const a = B.line.a;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const dx = e.x - A.x;
    const dy = e.y - A.y;
    const b = dx * c + dy * s;
    const l = -b + Math.sqrt(Math.max(0, b * b - (dx * dx + dy * dy - (A.r - 10) ** 2)));
    const w = e.r + 6;
    const f = B.st == 'charge' ? 1 : clamp(1 - B.t / .95, 0, 1);
    const box = (m, k) => {
      cx.beginPath();
      cx.moveTo(e.x - s * w, e.y + c * w);
      cx.lineTo(e.x - s * w + c * l * m, e.y + c * w + s * l * m);
      cx.lineTo(e.x + s * w + c * l * m, e.y - c * w + s * l * m);
      cx.lineTo(e.x + s * w, e.y - c * w);
      cx.closePath();
      cx.fillStyle = k;
      cx.fill();
    };
    box(1, '#5a0f0a66');
    cx.strokeStyle = '#fff3e0';
    cx.lineWidth = 4;
    cx.stroke();
    box(f, '#ff3b2a88');
  }
  for (const h of B.haz) {
    if (h.t > h.m) continue;
    const f = 1 - h.t / h.m;
    disc(h.x, h.y, h.r, '#5a0f0a55', '#fff3e0', 4);
    disc(h.x, h.y, h.r * f, '#ff3b2a99');
  }
  cx.lineCap = 'butt';
  for (const w of B.waves) {
    if (w.wait > 0) continue;
    for (const [c, q] of [['#4a0d08aa', 34], ['#ff4a2e', 20], ['#ffe0b0', 7]]) {
      cx.beginPath();
      cx.arc(w.x, w.y, w.r, w.gap + w.gw, w.gap - w.gw + TAU);
      cx.strokeStyle = c;
      cx.lineWidth = q;
      cx.stroke();
    }
  }
  cx.lineCap = 'round';
}
