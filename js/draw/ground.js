// The floor and everything painted on it: paths, warnings, fire, rings and shadows.
import { clamp, cx, TAU } from '../core.js';
import { TUNE } from '../tuning.js';
import { MODS } from '../data/modifiers.js';
import { TILES } from '../data/tiles.js';
import { smokeR } from '../casting.js';
import { drawBossGround } from './boss.js';
import { disc, put, sprite } from './sprites.js';
import { tileOf } from './tiles.js';
import { flat, ground, H, scr, W, Z } from './view.js';
import { pullR } from '../evolutions.js';
import { S } from '../state.js';

function strokeMap(style, extra) {
  cx.strokeStyle = style;
  for (const q of S.map.sh) {
    const r = q[4] + extra, a = scr(q[0], q[1]), b = scr(q[2], q[3]), m = r * Z + 60;
    if (Math.max(a[0], b[0]) < -m || Math.min(a[0], b[0]) > W + m || Math.max(a[1], b[1]) < -m || Math.min(a[1], b[1]) > H + m) continue;
    cx.lineWidth = r * 2;
    cx.beginPath();
    cx.moveTo(q[0], q[1]);
    cx.lineTo(q[2] + .01, q[3]);
    cx.stroke();
  }
}

// water, floating pads, then the path as a thick slab with its floor pattern
function drawPath() {
  const M = S.map, T = TILES[S.rt.tile];
  ground();
  for (const d of M.deco) {
    if (d.k == 'pad') {
      const a = scr(d.x, d.y);
      if (a[0] > -60 && a[0] < W + 60 && a[1] > -60 && a[1] < H + 60) {
        disc(d.x + 6, d.y + 6, 24 * d.s, T.pad[2]);
        cx.beginPath();
        cx.moveTo(d.x, d.y);
        cx.arc(d.x, d.y, 24 * d.s, .4, TAU - .2);
        cx.fillStyle = T.pad[d.s > 1 ? 0 : 1];
        cx.fill();
      }
    }
  }
  ground(52);
  strokeMap(T.s[0], 16);
  ground(38);
  strokeMap(T.s[1], 4);
  ground(18);
  strokeMap(T.s[2], 4);
  ground();
  strokeMap(T.s[3], 4);
  strokeMap(tileOf(T), -6);
}

// the ring at your feet: one arc per dodge
function drawDodgeRing() {
  const p = S.p;
  disc(p.x + 3, p.y + 3, 17, '#1c2b2877');
  // white when ready, gold while it comes back
  const dm = S.m.dashes, dn = Math.min(p.dn, dm), gap = dm > 1 ? .22 : 0, seg = TAU / dm;
  for (let i = 0; i < dm; i++) {
    const a0 = (dm > 1 ? -1.57 : -2.36) + i * seg + gap;
    const len = seg - gap * 2;
    const f = i < dn ? 1 : i == dn ? 1 - p.dcd / (p.dcm || TUNE.dashCd) : 0;
    const arc = (q, c, w) => {
      cx.beginPath();
      cx.arc(p.x, p.y, 24, a0, a0 + len * q);
      cx.strokeStyle = c;
      cx.lineWidth = w;
      cx.stroke();
    };
    if (f < 1) {
      arc(1, '#00000055', 4);
    }
    if (f > 0) {
      arc(f, f < 1 ? '#ffd98a' : p.slow > 0 ? '#9be8ff' : '#ffffff', f < 1 ? 5 : 3.5);
    }
  }
}

export function drawGround(now) {
  const M = S.map, p = S.p;
  drawPath();
  const ex = M.exit, B = S.boss;
  if (M.arena) {
    const { x, y, r } = M.arena;
    disc(x, y, r - 34, null, '#0000002e', 10);
    disc(x, y, r - 52, null, '#ffffff30', 4);
    disc(x, y, 150, '#00000014', '#0000002e', 8);
    for (let i = 0; i < 12; i++) {
      const a = i * TAU / 12;
      disc(x + Math.cos(a) * (r - 86), y + Math.sin(a) * (r - 86), 7, '#00000033');
    }
  }
  if (!M.arena || B?.dead && S.t > B.end + 1.6) {
    disc(ex[0], ex[1], 75, '#f3ead833', '#f3ead8', 5);
    disc(ex[0], ex[1], 45 + Math.sin(now / 300) * 8, '#ffe9b0aa');
  }
  for (const t of M.stations || []) {
    if (t.k == 'pool') {
      disc(t.x, t.y, t.r, '#6f6248');
      disc(t.x, t.y, t.r - 12, t.used ? '#4d4634' : '#3fb6c9', t.used ? null : '#c9f6ff', 4);
      if (!t.used) {
        disc(t.x, t.y, 20 + (now / 40 % 46), null, '#c9f6ff', 2);
      }
    } else {
      disc(t.x, t.y, t.r, '#ffd23f22', '#ffd23f', 3);
    }
  }
  if (M.camp) {
    disc(425, -235, 150 + Math.sin(now / 130) * 5, '#ffb04a2e');
  }
  for (const s of M.shrines) {
    disc(s.x, s.y, 62, s.used ? '#00000022' : '#b6402f55', s.used ? '#6b7567' : '#ff6b4a', 4);
    if (s.ch > 0 && !s.used) {
      cx.beginPath();
      cx.moveTo(s.x, s.y);
      cx.arc(s.x, s.y, 62, -1.57, -1.57 + TAU * s.ch / 1.1);
      cx.fillStyle = '#ff6b4aaa';
      cx.fill();
    }
  }
  if (S.pow.smoke) {
    const r = smokeR(S.pow.smoke);
    disc(p.x, p.y, r, '#b5dc6230', '#d8f59a99', 3);
    if (S.evo.blades) { // how far the Reaper's wheel pulls from
      const q = now / 700 % 1;
      disc(p.x, p.y, pullR(), null, '#d8f59a44', 2);
      disc(p.x, p.y, pullR() + (r - pullR()) * q, null, '#d8f59a55', 3);
    }
    for (let i = 0; i < 9; i++) {
      const a = now / 1500 * (i % 2 ? 1 : -.8) + i * .7, q = r * (.35 + .5 * ((i * 37 % 10) / 10));
      disc(p.x + Math.cos(a) * q, p.y + Math.sin(a) * q, r * .2, '#cdee8433');
    }
  }
  for (const q of S.patch) {
    const a = clamp(q.t, 0, 1), r = q.r * (.92 + .08 * Math.sin(now / 90 + q.x));
    cx.globalAlpha = a * .75;
    disc(q.x, q.y, r, q.mine ? '#ffb04a' : '#e2331c', q.mine ? null : '#5a0f0a', 4);
    disc(q.x, q.y, r * .5, q.mine ? '#ffe28a' : '#ff8a3d');
  }
  cx.globalAlpha = 1;
  for (const e of S.E) {
    if (e.act) {
      const a = e.act, f = 1 - ((a.ph == 'wind' ? a.A.air : 0) + Math.max(0, a.t)) / a.all;
      disc(a.x, a.y, a.A.r, '#5a0f0a55', '#fff3e0', 4);
      disc(a.x, a.y, a.A.r * f, '#ff3b2a99');
    }
  }
  if (B) {
    drawBossGround(B, now);
  }
  for (const q of S.tele) {
    const c = q.k == 'frost' ? '#9be8ff' : MODS.blinking.c, f = 1 - q.t / q.m;
    disc(q.x, q.y, q.r, c + '33', c, 4);
    disc(q.x, q.y, q.r * f, c + '66');
  }
  for (const q of S.fx) {
    const f = q.t / q.m;
    if (q.k == 'ring') {
      cx.globalAlpha = f;
      disc(q.x, q.y, q.r * (1 - f * .6), q.fill ? q.c + '88' : null, q.c, 9 * f + 2);
      cx.globalAlpha = 1;
    } else if (q.k == 'bell') {
      disc(q.x, q.y, q.r * .9, '#00000033', '#ffd98a88', 3);
    }
  }
  for (const e of S.E) {
    if (e.boss) {
      disc(e.x, e.y, e.r + 14, '#c8442e44', '#ff6b4a', 5);
    } else if (e.elite) {
      disc(e.x, e.y, e.r + 13, e.elite == 'blue' ? '#1f6fe055' : '#e0a80055', e.elite == 'blue' ? '#5aa9ff' : '#ffd23f', 4);
    } else {
      disc(e.x + 4, e.y + 4, e.r * 1.05, '#1c2b2855');
    }
  }
  drawDodgeRing();
  flat();
  for (const q of S.fx) {
    if (q.k == 'ghost') {
      cx.globalAlpha = q.t / q.m * .45;
      put(sprite('hero'), q.x, q.y, 0, 1.12, q.f);
    }
  }
  cx.globalAlpha = 1;
  for (const o of S.orbs) {
    disc(o.x + 3, o.y + 3, 10, '#00000055');
  }
}
