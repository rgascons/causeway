// Everything that stands up, drawn from back to front.
import { clamp, cx, TAU } from '../core.js';
import { TILES } from '../data/tiles.js';
import { COL, prism, put, sprite } from './sprites.js';
import { H, scr, W, Z } from './view.js';
import { S } from '../state.js';

function drawMonster(o, now) {
  const p = S.p;
  const c = o.elite == 'blue' ? '#2f7fe6' : o.elite ? '#efb810' : o.drowned ? '#5c9a92' : COL[o.k];
  const A = o.act;
  const air = A && A.ph == 'air' ? Math.sin(Math.PI * clamp(A.t / A.A.air, 0, 1)) * A.A.h : 0;
  put(sprite(o.k, c, o.flash > 0, o.elite ? 1 : 0), o.x, o.y, A ? air : o.stun > 0 ? 0 : Math.abs(Math.sin(o.ph)) * 5, o.size, S.p.x - S.p.y < o.x - o.y, A ? (A.ph == 'wind' ? .68 : 1.12) : o.stun > 0 ? .82 : 1);
  if (o.ice > S.t) { // frozen solid
    cx.globalAlpha = .6;
    put(sprite('crystal', '#9be8ff'), o.x, o.y, 0, .8 * o.size);
    cx.globalAlpha = 1;
  }
  if (o.stun > .05 && !A) {
    const b = scr(o.x, o.y, o.boss ? 175 : o.k == 'brute' ? 58 : 34);
    cx.fillStyle = '#ffe28a';
    for (let i = 0; i < 3; i++) {
      const g = now / 160 + i * 2.1;
      cx.fillRect(b[0] + Math.cos(g) * 11 * Z - 2, b[1] + Math.sin(g) * 4 * Z - 2, 4, 4);
    }
  }
  if (o.slow > 0 || o.burn > 0) {
    const a = scr(o.x, o.y, 14 * o.size);
    cx.globalAlpha = .45;
    cx.beginPath();
    cx.arc(a[0], a[1], 11 * o.size * Z, 0, TAU);
    cx.fillStyle = o.burn > 0 ? '#ff7a3d' : '#9be8ff';
    cx.fill();
    cx.globalAlpha = 1;
  }
}

function drawObstacle(o) {
  put(sprite(o.k), o.x, o.y, 0, 1);
}

function drawScenery(o) {
  const T = TILES[S.rt.tile];
  put(sprite(o.k, o.k == 'arch' ? T.arch : undefined), o.x, o.y, 0, o.s * 1.15);
}

function drawGatePost(o) {
  const a = scr(o.x, o.y), h = 8 + 50 * o.g.rise;
  if (a[0] > -40 && a[0] < W + 40 && a[1] > -40 && a[1] < H + 90) {
    cx.save();
    cx.translate(a[0], a[1]);
    cx.scale(Z, Z);
    prism(cx, 0, 0, 11, h, o.g.boss ? '#2f7f78' : o.g.pack.kind == 'blue' ? '#4f86b8' : '#c79a2c', .75);
    cx.restore();
  }
}

function drawShrine(o) {
  const a = scr(o.x, o.y);
  if (a[0] > -60 && a[0] < W + 60 && a[1] > -60 && a[1] < H + 90) {
    cx.save();
    cx.translate(a[0], a[1]);
    cx.scale(Z, Z);
    prism(cx, 0, 0, 17, 16, '#6b7567');
    prism(cx, 0, -16, 9, 30, o.used ? '#59635a' : '#ff6b4a', .3);
    cx.restore();
  }
}

function drawHero(o, now) {
  const p = S.p;
  if (!(p.inv > 0 && (now / 60 | 0) % 2)) {
    put(sprite('hero'), p.x, p.y, Math.abs(Math.sin(p.walk)) * 6, 1.12, p.face < 0);
  }
}

function drawBlade(o) {
  const a = scr(o[0], o[1], 16);
  cx.save();
  cx.translate(a[0], a[1]);
  const big = S.evo.blades ? 1.7 : 1;
  cx.scale(Z * big, Z * .75 * big);
  cx.rotate(o[2] + .8 + S.ang * 3);
  cx.beginPath();
  cx.arc(0, 0, 19, -1.5, 1.5);
  cx.arc(-9, 0, 17, 1.15, -1.15, true);
  cx.closePath();
  cx.fillStyle = S.evo.blades ? '#e4f7b0' : '#fff';
  cx.fill();
  cx.strokeStyle = S.evo.blades ? '#4f7a1c' : '#4d6660';
  cx.lineWidth = 1.5;
  cx.stroke();
  cx.restore();
}

function drawDrop(d, now) {
  const b = Math.abs(Math.sin(now / 260 + d.x)) * 5, a = scr(d.x, d.y, 4 + b);
  if (a[0] < -20 || a[0] > W + 20 || a[1] < -20 || a[1] > H + 20) return;
  cx.save();
  cx.translate(a[0], a[1]);
  cx.scale(Z, Z);
  if (d.k == 'xp') {
    const s = d.v > 4 ? 8 : 5;
    cx.fillStyle = '#0f5a38';
    cx.beginPath();
    cx.moveTo(0, -s - 2);
    cx.lineTo(s + 1.5, 0);
    cx.lineTo(0, s + 2);
    cx.lineTo(-s - 1.5, 0);
    cx.fill();
    cx.fillStyle = '#7be0a3';
    cx.beginPath();
    cx.moveTo(0, -s);
    cx.lineTo(s, 0);
    cx.lineTo(0, s);
    cx.lineTo(-s, 0);
    cx.fill();
  } else if (d.k == 'gold') {
    cx.fillStyle = '#7a5200';
    cx.beginPath();
    cx.ellipse(0, 2, 7, 6, 0, 0, TAU);
    cx.fill();
    cx.fillStyle = '#ffd23f';
    cx.beginPath();
    cx.ellipse(0, 0, 7, 5.5, 0, 0, TAU);
    cx.fill();
  } else if (d.k == 'heal') {
    cx.fillStyle = '#fff';
    cx.fillRect(-9, -9, 18, 18);
    cx.fillStyle = '#e2331c';
    cx.fillRect(-2.5, -7, 5, 14);
    cx.fillRect(-7, -2.5, 14, 5);
  } else {
    const c = d.it.rare ? '#ffd23f' : '#5aa9ff';
    cx.globalAlpha = .35;
    cx.fillStyle = c;
    cx.fillRect(-5, -130, 10, 130);
    cx.globalAlpha = 1;
    prism(cx, 0, 4, 12, 13, c);
  }
  cx.restore();
}

export function drawActors(now) {
  const M = S.map, p = S.p, B = S.boss;
  const L = [];
  for (const e of S.E) {
    L.push([e.x + e.y, drawMonster, e]);
  }
  for (const o of M.obs) {
    L.push([o.x + o.y, drawObstacle, o]);
  }
  for (const o of M.deco) {
    if (o.k != 'pad') {
      L.push([o.x + o.y, drawScenery, o]);
    }
  }
  for (const g of M.gates) {
    for (let i = -5; i < 6; i++) {
      const q = i * g.h / 5.54, x = g.x + g.nx * q, y = g.y + g.ny * q;
      L.push([x + y, drawGatePost, { x, y, g }]);
    }
  }
  for (const s of M.shrines) {
    L.push([s.x + s.y, drawShrine, s]);
  }
  for (const d of S.drops) {
    L.push([d.x + d.y, drawDrop, d]);
  }
  L.push([p.x + p.y, drawHero, p]);
  if (S.pow.blades && S.bl) {
    for (const b of S.bl) {
      L.push([b[0] + b[1], drawBlade, b]);
    }
  }
  L.sort((a, b) => a[0] - b[0]);
  for (const [, drawIt, o] of L) {
    drawIt(o, now);
  }
  // stay visible when the boss stands in front of you
  if (B?.e && !B.dead) {
    const a = scr(p.x, p.y), b = scr(B.e.x, B.e.y), u = b[1] - a[1];
    if (u > 0 && u < 230 * Z && Math.abs(a[0] - b[0]) < 95 * Z) {
      cx.globalAlpha = .5;
      put(sprite('hero'), p.x, p.y, 0, 1.12, p.face < 0);
      cx.globalAlpha = 1;
    }
  }
}
