// Things in the air: falling bells, orbs, bolts, lightning and sparks.
import { cx, TAU } from '../core.js';
import { bellPath } from './sprites.js';
import { H, scr, W, Z } from './view.js';
import { on, S } from '../state.js';

function drawShard(s) {
  const a = scr(s.x, s.y, 16), b = scr(s.x - s.vx * .05, s.y - s.vy * .05, 16);
  for (const [c, w] of [['#3f9fd0', 7], ['#e9fbff', 3]]) {
    cx.strokeStyle = c;
    cx.lineWidth = w * Z;
    cx.beginPath();
    cx.moveTo(...b);
    cx.lineTo(...a);
    cx.stroke();
  }
}

export function drawAir() {
  const B = S.boss;
  if (B) {
    for (const h of B.haz) {
      if (h.bell && h.t < h.m) {
        const a = scr(h.x, h.y, Math.max(0, h.t) * 620);
        cx.save();
        cx.translate(a[0], a[1]);
        cx.scale(Z * 1.7, Z * 1.7);
        bellPath(cx, '#1f5c58', '#7fd6c8');
        cx.restore();
      }
    }
  }
  for (const e of S.E) {
    if (e.cast > 0) {
      const a = scr(e.x, e.y, (e.boss ? 66 : 50) * e.size), f = 1 - e.cast / .65;
      cx.fillStyle = '#ff7ad966';
      cx.beginPath();
      cx.arc(a[0], a[1], (8 + 16 * f) * Z, 0, TAU);
      cx.fill();
      cx.fillStyle = '#fff';
      cx.beginPath();
      cx.arc(a[0], a[1], (2 + 6 * f) * Z, 0, TAU);
      cx.fill();
    }
  }
  for (const o of S.orbs) {
    const a = scr(o.x, o.y, 16);
    for (const [q, c] of [[14, '#3a0f33'], [11.5, '#ff5fd2'], [5.5, '#fff']]) {
      cx.fillStyle = c;
      cx.beginPath();
      cx.arc(a[0], a[1], q * Z, 0, TAU);
      cx.fill();
    }
  }
  for (const s of S.shots) {
    if (s.ice) {
      drawShard(s);
      continue;
    }
    const a = scr(s.x, s.y, 18), b = scr(s.x - s.vx * .05, s.y - s.vy * .05, 18);
    cx.strokeStyle = '#ff6b4a';
    cx.lineWidth = 8 * Z;
    cx.beginPath();
    cx.moveTo(...b);
    cx.lineTo(...a);
    cx.stroke();
    cx.fillStyle = '#fff0c2';
    cx.beginPath();
    cx.arc(a[0], a[1], 6 * Z, 0, TAU);
    cx.fill();
  }
  for (const q of S.fx) {
    if (q.k == 'p') {
      const a = scr(q.x, q.y, q.z), s = 6 * Z * q.t * 2;
      cx.fillStyle = q.c;
      cx.fillRect(a[0] - s / 2, a[1] - s / 2, s, s);
    } else if (q.k == 'arc') {
      for (const [c, w] of [['#8f5be8', 7], ['#fff', 2.5]]) {
        cx.strokeStyle = c;
        cx.lineWidth = w * Z;
        cx.beginPath();
        q.pts.forEach((t, i) => {
          const a = scr(t[0], t[1], 16);
          if (i) {
            const b = scr(...q.pts.at(i - 1), 16);
            cx.lineTo((a[0] + b[0]) / 2 + Math.sin(i * 9 + q.t * 90) * 11 * Z, (a[1] + b[1]) / 2 + Math.cos(i * 7 + q.t * 70) * 9 * Z);
            cx.lineTo(...a);
          } else {
            cx.moveTo(...a);
          }
        });
        cx.stroke();
      }
    } else if (q.k == 'bell') {
      const a = scr(q.x, q.y, Math.max(0, q.t) * 620);
      cx.save();
      cx.translate(a[0], a[1]);
      cx.scale(Z * 1.5, Z * 1.5);
      cx.fillStyle = '#e9b04f';
      cx.beginPath();
      cx.moveTo(-15, 0);
      cx.quadraticCurveTo(-9, -8, -9, -17);
      cx.quadraticCurveTo(0, -30, 9, -17);
      cx.quadraticCurveTo(9, -8, 15, 0);
      cx.closePath();
      cx.fill();
      cx.fillStyle = '#ffd98a';
      cx.fillRect(-15, -3, 30, 4);
      cx.restore();
    }
  }
}

// the Nightfall curse: you only see what is close to you
export function drawNight() {
  const p = S.p;
  if (on('night') && !S.over) {
    const nl = S.boss ? 1.2 : 1;
    const a = scr(p.x, p.y, 20);
    const g = cx.createRadialGradient(a[0], a[1], 170 * Z * nl, a[0], a[1], 390 * Z * nl);
    g.addColorStop(0, '#04080c00');
    g.addColorStop(1, '#04080cf2');
    cx.fillStyle = g;
    cx.fillRect(0, 0, W, H);
  }
}
