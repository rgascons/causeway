// Words and signs over the picture: elite names, damage numbers, hints and the arrow.
import { clamp, cx, hyp } from '../core.js';
import { LEAPING, MODS } from '../data/modifiers.js';
import { H, scr, W, Z } from './view.js';
import { fighting } from '../enemies/boss.js';
import { S } from '../state.js';

function label(t, x, y) {
  cx.font = '700 16px "Alegreya Sans",sans-serif';
  cx.lineWidth = 4;
  cx.strokeStyle = '#0a1d1d';
  cx.strokeText(t, x, y);
  cx.fillStyle = '#f3ead8';
  cx.fillText(t, x, y);
}

function drawEliteTags() {
  const tags = [];
  cx.textAlign = 'center';
  for (const e of S.E) {
    if (e.elite) {
      const a = scr(e.x, e.y, (e.k == 'brute' || e.k == 'acolyte' ? 62 : e.k == 'grunt' ? 46 : 32) * e.size);
      if (a[0] < -80 || a[0] > W + 80 || a[1] < -20 || a[1] > H + 60) continue;
      const w = (e.elite == 'blue' ? 34 : 74) * Math.max(Z, .8);
      cx.fillStyle = '#0a1d1d';
      cx.fillRect(a[0] - w / 2 - 1, a[1] - 1, w + 2, 7);
      cx.fillStyle = e.elite == 'blue' ? '#5aa9ff' : '#ffd23f';
      cx.fillRect(a[0] - w / 2, a[1], w * clamp(e.hp / e.max, 0, 1), 5);
      if (e.elite == 'yellow' || e.pack.lead === e || !e.pack.lead || e.pack.lead.dead) {
        e.pack.lead = e;
        const ly = e.elite == 'blue' ? 20 : 6;
        tags.push(() => {
          cx.font = '800 14px "Alegreya Sans",sans-serif';
          const T = e.mods.map(m => MODS[m]);
          if (e.elite == 'yellow' && !e.mods.includes('blinking')) {
            T.unshift(LEAPING);
          }
          let x = a[0] - T.reduce((s, m) => s + cx.measureText(m.n).width + 8, -8) / 2;
          cx.textAlign = 'left';
          cx.lineWidth = 3.5;
          cx.strokeStyle = '#0a1d1d';
          for (const m of T) {
            cx.strokeText(m.n, x, a[1] - ly);
            cx.fillStyle = m.c;
            cx.fillText(m.n, x, a[1] - ly);
            x += cx.measureText(m.n).width + 8;
          }
          cx.textAlign = 'center';
        });
      }
    }
  }
  tags.forEach(f => f());
}

function drawNumbers() {
  for (const n of S.num) {
    const a = scr(n.x, n.y, n.z + (.6 - n.t) * 50);
    cx.globalAlpha = clamp(n.t * 3, 0, 1);
    cx.font = `800 ${n.c ? 20 : 14}px "Alegreya Sans",sans-serif`;
    cx.lineWidth = 3;
    cx.strokeStyle = '#0a1d1d';
    cx.strokeText(n.v, a[0], a[1]);
    cx.fillStyle = n.g ? '#7be0a3' : n.c ? '#ffd23f' : '#fff';
    cx.fillText(n.v, a[0], a[1]);
  }
  cx.globalAlpha = 1;
}

function drawHints() {
  const M = S.map, p = S.p;
  for (const t of M.stations || []) {
    if (!t.in) {
      const a = scr(t.x, t.y, t.k == 'shop' ? 118 : 34);
      label(t.k == 'shop' ? 'Store' : t.used ? 'Dry' : 'Healing pool, one use', a[0], a[1]);
    }
  }
  if (M.camp) {
    const a = scr(M.exit[0], M.exit[1], 50);
    label('To map 4', a[0], a[1]);
  }
  const near1 = M.shrines.find(s => !s.used && hyp(s.x - p.x, s.y - p.y) < 230);
  if (near1) {
    const a = scr(near1.x, near1.y, 70);
    label('Stand here to call an elite', a[0], a[1]);
  }
}

// points to the next gate, or the exit
function drawArrow() {
  const M = S.map;
  if (!S.over && !M.camp && !fighting()) {
    const g = M.gates.find(g => !g.open), q = g ? [g.x, g.y] : M.exit;
    let tx = q[0], ty = q[1];
    const i = M.cum.findIndex(c => c > S.prog * M.len + 150);
    if (i > 0 && M.cum[i] < (g ? g.at : 1e9)) {
      tx = M.P[i][0];
      ty = M.P[i][1];
    }
    const a = scr(tx, ty), dx = a[0] - W / 2, dy = a[1] - H / 2, l = hyp(dx, dy);
    if (l > 150) {
      const m = Math.min(W, H) * .33, x = W / 2 + dx / l * m, y = H / 2 + dy / l * m * .9;
      cx.save();
      cx.translate(x, y);
      cx.rotate(Math.atan2(dy, dx));
      cx.globalAlpha = .85;
      cx.fillStyle = '#f3ead8';
      cx.strokeStyle = '#0a1d1d';
      cx.lineWidth = 3;
      cx.beginPath();
      cx.moveTo(15, 0);
      cx.lineTo(-8, -10);
      cx.lineTo(-3, 0);
      cx.lineTo(-8, 10);
      cx.closePath();
      cx.stroke();
      cx.fill();
      cx.restore();
    }
  }
}

export function drawLabels() {
  drawEliteTags();
  drawNumbers();
  drawHints();
  drawArrow();
}
