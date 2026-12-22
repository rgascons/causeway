// Monster attacks: leaps, slams, orbs and elite modifiers.
import { hyp, R, rr, TAU } from '../core.js';
import { TUNE } from '../tuning.js';
import { snd } from '../sound.js';
import { hurt, puff } from '../combat.js';
import { H, scr, W } from '../draw/view.js';
import { mob } from './spawn.js';
import { on, S } from '../state.js';
import { CELL } from '../world/map.js';
import { cellOf, constrain, okCell } from '../world/paths.js';

// telegraphed attacks: wind up in place, jump to a marked spot, and get stuck for a moment if it misses
const ATK = {
  runner: { n: 'runner leap', near: 95, far: 250, wind: .4, air: .34, r: 38, dmg: 1.3, cd: [2.6, 4.6], h: 46 }, brute: { n: 'brute slam', near: 70, far: 230, wind: .5, air: .34, r: 88, dmg: 1.35, cd: [4, 6.5], h: 70 },
  elite: { n: 'elite leap', near: 80, far: 320, wind: .55, air: .4, r: 80, dmg: 1.1, cd: [2.8, 4.4], h: 95, again: .34 }
};

export function tryAttack(e, d) {
  const big = e.elite == 'yellow', A = big ? ATK.elite : ATK[e.k], p = S.p;
  if (!A || e.elite && e.mods.includes('blinking') || e.act || e.stun > 0 || e.lc > 0 || !big && S.leapT > 0 || d < A.near || d > A.far) return;
  let n = 0;
  for (const o of S.E) {
    if (o.act && o.elite != 'yellow') {
      n++;
    }
  }
  if (!big && n >= TUNE.leapMax) return;
  const c = S.map.dist[cellOf(e.x, e.y)];
  if (c === undefined || c < 0 || c * CELL > d * 1.7 + 60) return;
  e.act = { A, left: big ? (e.mods.length > 2 ? 2 : 1) : 0 };
  aim(e, A.wind);
  S.leapT = TUNE.leapGap;
  S.acts[A.n] = (S.acts[A.n] || 0) + 1;
  snd.crouch();
}

function aim(e, wind) {
  const p = S.p, A = e.act.A;
  // some aim where you stand, the rest where you will be if you keep going: change direction or dodge
  const lead = R() < (e.k == 'runner' ? .6 : .5) ? (wind + A.air) * rr(.75, 1.05) : 0;
  let x = p.x + (p.vx || 0) * lead, y = p.y + (p.vy || 0) * lead;
  if (!okCell(cellOf(x, y))) {
    x = p.x;
    y = p.y;
  }
  Object.assign(e.act, { ph: 'wind', t: wind, x, y, all: wind + A.air });
}

export function runAttack(e, dt) {
  const a = e.act, A = a.A, p = S.p;
  a.t -= dt;
  if (a.ph == 'wind') {
    if (a.t <= 0) {
      a.ph = 'air';
      a.t = A.air;
      a.vx = (a.x - e.x) / A.air;
      a.vy = (a.y - e.y) / A.air;
    }
    return;
  }
  e.x += a.vx * dt;
  e.y += a.vy * dt;
  if (a.t > 0) return;
  const got = hyp(p.x - e.x, p.y - e.y) < A.r + 8 && hurt(e.dmg * A.dmg, A.n, e);
  e.atk = .7;
  if (!got && a.left > 0) {
    a.left--;
    aim(e, A.again);
    S.acts[A.n]++;
    snd.crouch();
  } else {
    e.act = null;
    e.lc = rr(...A.cd);
    e.stun = got ? .2 : A.again ? 1.2 : TUNE.missStun;
  }
  if (e.k == 'brute') {
    snd.slam();
    S.shake = Math.max(S.shake, 4);
  }
  S.fx.push({ k: 'ring', x: e.x, y: e.y, r: A.r, t: .22, m: .22, c: '#fff3e0', fill: 1 });
}

// acolytes keep their distance and throw slow orbs; columns and gates stop the orbs
export function shooter(e, d, dt) {
  const p = S.p;
  if (e.cast > 0) {
    e.cast -= dt;
    if (e.cast <= 0) {
      const n = e.elite ? 3 : 1;
      const t = R() < .5 ? d / TUNE.orbSpeed * .6 : 0;
      const a = Math.atan2(p.y + (p.vy || 0) * t - e.y, p.x + (p.vx || 0) * t - e.x);
      for (let i = 0; i < n; i++) {
        const b = a + (i - (n - 1) / 2) * .32;
        S.orbs.push({ x: e.x, y: e.y, vx: Math.cos(b) * TUNE.orbSpeed, vy: Math.sin(b) * TUNE.orbSpeed, t: 2.6, d: e.dmg * .9 });
      }
      e.lc = rr(3.4, 5.2) * (on('choir') ? .5 : 1);
      S.acts['acolyte orb'] = (S.acts['acolyte orb'] || 0) + n;
      snd.orb();
    }
    return 0;
  }
  if (e.lc <= 0 && d < 380 && !(e.stun > 0)) {
    const [x, y] = scr(e.x, e.y);
    let n = 0;
    for (const o of S.E) {
      if (o.cast > 0) {
        n++;
      }
    }
    if (n < TUNE.shootMax * (on('choir') ? 2 : 1) && x > 20 && x < W - 20 && y > 20 && y < H - 10) {
      e.cast = .65;
      snd.cast();
      return 0;
    }
  }
  return d < 170 ? -1 : d < 290 ? 0 : 1;
}

export function flyOrbs(dt) {
  const p = S.p;
  for (const o of S.orbs) {
    o.t -= dt;
    o.x += o.vx * dt;
    o.y += o.vy * dt;
    if (S.map.obs.some(q => hyp(q.x - o.x, q.y - o.y) < q.r + 5) || S.map.gates.some(g => !g.open && Math.abs((o.x - g.x) * g.dx + (o.y - g.y) * g.dy) < 16 && Math.abs((o.x - g.x) * g.nx + (o.y - g.y) * g.ny) < g.h)) {
      o.t = 0;
      puff(o.x, o.y, '#ff7ad9', 4);
    } else if (hyp(p.x - o.x, p.y - o.y) < 21 && !(p.dash > 0 && p.saved)) {
      if (hurt(o.d, o.n || 'acolyte orb', o.e) || !(p.dash > 0)) {
        o.t = 0;
        puff(o.x, o.y, '#ff7ad9', 6);
      }
      if (S.over) return;
    }
  }
  S.orbs = S.orbs.filter(o => o.t > 0);
}

export function modsTick(e, d, dt) {
  const M = e.mods;
  if (e.calls && e.hp < e.max * e.calls / 3) {
    e.calls--;
    S.fx.push({ k: 'ring', x: e.x, y: e.y, r: 130, t: .45, m: .45, c: '#ffd23f' });
    snd.yellow();
    for (let i = 0; i < 7; i++) {
      const g = mob(R() < .4 ? 'runner' : 'grunt', e.x + rr(-110, 110), e.y + rr(-110, 110));
      constrain(g, g.r);
      puff(g.x, g.y, '#ffd23f', 3);
    }
  }
  if (M.includes('burning') && (e.tr -= dt) <= 0) {
    e.tr = .5;
    S.patch.push({ x: e.x, y: e.y, r: 32 * Math.min(e.size, 1.4), t: 3.6 });
    if (d < 500) {
      snd.burning();
    }
  }
  if (M.includes('freezing') && (e.fc -= dt) <= 0 && d < 330) {
    e.fc = rr(4.5, 6.5);
    S.tele.push({ k: 'frost', e, x: e.x, y: e.y, r: e.elite == 'blue' ? 115 : 165, t: 1.05, m: 1.05 });
    snd.freezing();
  }
  if (M.includes('blinking') && (e.bc -= dt) <= 0 && d > 170) {
    e.bc = rr(4, 6);
    const a = R() * TAU, x = S.p.x + Math.cos(a) * 55, y = S.p.y + Math.sin(a) * 55;
    if (okCell(cellOf(x, y))) {
      S.tele.push({ k: 'blink', e, x, y, r: 70, t: .9, m: .9 });
      snd.blinking();
    }
  }
}
