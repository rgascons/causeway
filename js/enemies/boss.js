// The Drowned Bellringer, in a round arena at the end of map 5.
import { hyp, R, rr, TAU } from '../core.js';
import { TUNE } from '../tuning.js';
import { snd } from '../sound.js';
import { hurt, puff } from '../combat.js';
import { mob } from './spawn.js';
import { ev, save } from '../log.js';
import { drop } from '../loot.js';
import { dep, harm, on, S } from '../state.js';
import { say } from '../ui/hud.js';
import { CELL } from '../world/map.js';
import { constrain, steer } from '../world/paths.js';

export const BOSS = {
  n: 'The Drowned Bellringer', hp: 52000, r: 44, size: 1.75, spd: 100, R: 430,
  touch: 11, slam: 15, wave: 10, charge: 17, bell: 10, orb: 5.5, // damage, before the map's own multiplier
  walk: [1.1, .9, .7], stuck: [1, .9, .8], crash: 2.8, soft: 1.5, // seconds between attacks and stuck after one, by phase; seconds stunned by a column, damage taken meanwhile
  adds: [12, 17, 22], addEvery: 5
};
const SLAM = { n: 'boss slam', r: 135, wind: .75, air: .42, h: 170 };
const angd = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
export const fighting = () => !!(S.boss && !S.boss.dead);

// each phase has to be seen: his health stops at two thirds and one third until he has called for help
export const bossFloor = e => S.boss.ph < 2 ? e.max * (2 - S.boss.ph) / 3 - 1 : 0;

export function startBoss() {
  const M = S.map, A = M.arena;
  M.gates.at(-1).open = false;
  S.flowT = 0;
  S.pool = S.roam = 0;
  for (const e of S.E) {
    if (hyp(e.x - A.x, e.y - A.y) > A.r + 15) {
      e.dead = true;
    }
  }
  S.boss = { ph: 0, st: 'fall', t: 1.5, t0: S.t, bag: [], waves: [], haz: [{ x: A.x, y: A.y, r: SLAM.r, t: 1.5, m: 1.5, d: BOSS.slam, n: SLAM.n }], addT: 3, last: '' };
  ev('boss', { st: 'start', hp: Math.round(S.p.hp) });
  snd.gate();
  snd.toll();
  say('The way shuts behind you', 'Lure his charge into a column to stun him');
  save();
}

// the drowned climb out at the rim, never right beside the player
function rise(n) {
  const A = S.map.arena, p = S.p;
  let a = 0;
  for (let i = 0; i < 20; i++) {
    a = R() * TAU;
    if (hyp(A.x + Math.cos(a) * (A.r - 50) - p.x, A.y + Math.sin(a) * (A.r - 50) - p.y) > 270) break;
  }
  for (let i = 0; i < n; i++) {
    const b = a + rr(-.45, .45);
    const q = A.r - rr(30, 80);
    const e = mob(R() < .4 ? 'runner' : 'grunt', A.x + Math.cos(b) * q, A.y + Math.sin(b) * q, { drowned: true });
    constrain(e, e.r);
    puff(e.x, e.y, '#5c9a92', 3);
  }
}

function bossPhase(e) {
  const B = S.boss;
  B.ph++;
  B.st = 'call';
  B.t = 1.5;
  B.waves = [];
  B.haz = [];
  B.bag = [];
  e.act = null;
  e.cast = 0;
  e.stun = 0;
  B.line = null;
  S.tele = S.tele.filter(q => q.e !== e);
  for (let i = 0; i < 3; i++) {
    rise(4 + B.ph * 2);
  }
  B.addT = BOSS.addEvery + 2;
  drop('heal', e.x, e.y, { v: 20 });
  drop('heal', e.x, e.y, { v: 20 });
  S.lvl++;
  S.need = TUNE.xpNeed(S.lvl);
  S.lvlq++;
  S.shake = 10;
  snd.toll();
  S.fx.push({ k: 'ring', x: e.x, y: e.y, r: 300, t: .6, m: .6, c: '#7fd6c8' });
  say(B.ph == 1 ? 'He rings for the drowned' : 'The last toll');
  ev('boss', { st: 'phase ' + (B.ph + 1), secs: +(S.t - B.t0).toFixed(1), hp: Math.round(S.p.hp) });
}

export function bossDown(e) {
  const B = S.boss, A = S.map.arena;
  B.dead = true;
  B.end = S.t;
  B.waves = [];
  B.haz = [];
  S.orbs = [];
  S.tele = [];
  S.shake = 16;
  S.elites++;
  S.best = 1;
  for (const o of S.E) {
    if (!o.dead) {
      o.dead = true;
      puff(o.x, o.y, '#5c9a92', 4);
    }
  }
  for (let i = 0; i < 5; i++) {
    S.fx.push({ k: 'ring', x: e.x, y: e.y, r: 140 + i * 90, t: .5 + i * .12, m: .5 + i * .12, c: i % 2 ? '#ffd23f' : '#7fd6c8' });
  }
  for (let i = 0; i < 4; i++) {
    puff(e.x, e.y, i % 2 ? '#ffd23f' : '#2f7f78', 22);
  }
  for (let i = 0; i < 18; i++) {
    drop('gold', e.x, e.y, { v: Math.round(rr(3, 6) * (1 + dep()) * 1.6 * S.m.gold * (S.rec.from == 'boss' ? .25 : 1)) });
  }
  S.map.gates.at(-1).open = true;
  ev('boss', { st: 'won', secs: +(S.t - B.t0).toFixed(1), hp: Math.round(S.p.hp) });
  snd.toll();
  snd.level();
  say('The bell falls silent', 'Step into the light to finish the act');
}

const ringPos = (e, r) => {
  const A = S.map.arena, d = hyp(e.x - A.x, e.y - A.y);
  if (d > r) {
    e.x = A.x + (e.x - A.x) / d * r;
    e.y = A.y + (e.y - A.y) / d * r;
    return true;
  }
  return false;
};

// half the time he aims where you are heading
function bossAim(e, t) {
  const p = S.p;
  const lead = R() < .5 ? t * rr(.7, 1) : 0;
  const q = { x: p.x + (p.vx || 0) * lead, y: p.y + (p.vy || 0) * lead };
  ringPos(q, S.map.arena.r - 60);
  return q;
}

function bossLeap(e) {
  const q = bossAim(e, SLAM.wind + SLAM.air);
  const a = Math.atan2(S.p.y - q.y, S.p.x - q.x) + rr(.5, 1.1) * (R() < .5 ? -1 : 1);
  e.act = { A: SLAM, ph: 'wind', t: SLAM.wind, all: SLAM.wind + SLAM.air, ...q, gap: a };
  S.acts[SLAM.n] = (S.acts[SLAM.n] || 0) + 1;
  snd.crouch();
}

export const BA = {
  slam(e, B) {
    B.n = B.ph > 1 ? 2 : 1;
    B.st = 'slam';
    bossLeap(e);
  },
  charge(e, B) {
    B.n = B.ph > 1 ? 2 : 1;
    B.st = 'aim';
    B.t = 1;
    S.acts['boss charge'] = (S.acts['boss charge'] || 0) + 1;
    snd.crouch();
  },
  bells(e, B) {
    B.st = 'ring';
    B.t = .75;
    snd.toll();
  },
  orbs(e, B) {
    B.st = 'orbs';
    B.n = B.ph ? 3 : 2;
    B.a = R() * TAU;
    B.t = e.cast = .65;
    snd.cast();
  },
  frost(e, B) {
    const p = S.p, a = R() * TAU, q = { x: p.x + Math.cos(a) * 70, y: p.y + Math.sin(a) * 70 };
    ringPos(q, S.map.arena.r - 50);
    B.st = 'blink';
    B.t = .85;
    S.tele.push({ k: 'blink', e, ...q, r: 80, t: .8, m: .8 });
    snd.blinking();
  }
};

function stuck(B) {
  B.st = 'stuck';
  B.t = BOSS.stuck[B.ph];
}

function walk(B) {
  B.st = 'walk';
  B.t = BOSS.walk[B.ph];
}

// shockwaves and falling bells already on their way
function bossHazards(B, dt) {
  const p = S.p, A = S.map.arena, e = B.e, hm = harm();
  for (const w of B.waves) {
    if ((w.wait -= dt) > 0) continue;
    w.r += w.v * dt;
    if (!w.hit && Math.abs(hyp(p.x - w.x, p.y - w.y) - w.r) < 21 && Math.abs(angd(Math.atan2(p.y - w.y, p.x - w.x), w.gap)) > w.gw && hurt(BOSS.wave * hm, 'toll wave', e)) {
      w.hit = true;
    }
    if (S.over) return;
  }
  B.waves = B.waves.filter(w => w.r < A.r * 2);
  for (const h of B.haz) {
    h.t -= dt;
    if (h.t > 0) continue;
    snd.slam();
    S.shake = Math.max(S.shake, h.n == SLAM.n ? 12 : 3);
    S.fx.push({ k: 'ring', x: h.x, y: h.y, r: h.r, t: .25, m: .25, c: '#fff3e0', fill: 1 });
    if (hyp(p.x - h.x, p.y - h.y) < h.r + 6) {
      hurt(h.d * hm, h.n);
    }
    if (S.over) return;
  }
  B.haz = B.haz.filter(h => h.t > 0);
}

// what he does each tick, by state; v = where you are from him: dx, dy and distance d
const DO = {
  walk(e, B, dt, { dx, dy, d }) {
    const ph = B.ph;
    const A = S.map.arena;
    if (d > e.r + 22) {
      let mx = dx / d, my = dy / d;
      if (d > 150) {
        const s = steer(e);
        if (s) {
          mx = s[0];
          my = s[1];
        }
      }
      const v = BOSS.spd * (1 + .12 * ph) * (e.slow > 0 ? .75 : 1) * (on('swift') ? 1.2 : 1);
      e.x += mx * v * dt;
      e.y += my * v * dt;
      e.ph += dt * v * .05;
      constrain(e, 34);
      ringPos(e, A.r - 30);
    }
    if (B.t <= 0) {
      if (!B.bag.length) {
        B.bag = ['slam', 'charge', 'bells', 'orbs'];
        if (ph) {
          B.bag.push('frost');
        }
        B.bag.sort(() => R() - .5);
        if (B.bag.at(-1) == B.last) {
          B.bag.reverse();
        }
      }
      B.last = B.bag.pop();
      BA[B.last](e, B);
    }
  },
  slam(e, B, dt) {
    const ph = B.ph;
    const p = S.p;
    const hm = harm();
    const a = e.act;
    a.t -= dt;
    if (a.ph == 'wind') {
      if (a.t <= 0) {
        a.ph = 'air';
        a.t = SLAM.air;
        a.vx = (a.x - e.x) / SLAM.air;
        a.vy = (a.y - e.y) / SLAM.air;
      }
    } else {
      e.x += a.vx * dt;
      e.y += a.vy * dt;
      if (a.t <= 0) {
        e.act = null;
        constrain(e, 34);
        S.shake = 12;
        snd.slam();
        snd.toll();
        S.fx.push({ k: 'ring', x: a.x, y: a.y, r: SLAM.r, t: .25, m: .25, c: '#fff3e0', fill: 1 });
        const side = R() < .5 ? -1 : 1;
        for (let i = 0; i < (ph ? 2 : 1); i++) {
          B.waves.push({ x: a.x, y: a.y, r: SLAM.r * .6, v: 290, wait: i * .6, gap: a.gap + i * .6 * side, gw: .5 });
        }
        if (hyp(p.x - a.x, p.y - a.y) < SLAM.r + 8) {
          hurt(BOSS.slam * hm, SLAM.n, e);
        }
        if (S.over) return;
        if (--B.n > 0) {
          bossLeap(e);
        } else {
          stuck(B);
        }
      }
    }
  },
  // the line follows you, then holds still just before he goes
  aim(e, B, dt, { dx, dy }) {
    if (B.t > .42 || !B.line) {
      B.line = { a: Math.atan2(dy, dx) };
    }
    if (B.t <= 0) {
      B.st = 'charge';
      B.t = 2;
      B.hitP = false;
      snd.dash();
    }
  },
  charge(e, B, dt) {
    const A = S.map.arena;
    const M = S.map;
    const p = S.p;
    const hm = harm();
    const a = B.line.a;
    e.x += Math.cos(a) * 840 * dt;
    e.y += Math.sin(a) * 840 * dt;
    S.shake = Math.max(S.shake, 3);
    if (!B.hitP && hyp(p.x - e.x, p.y - e.y) < e.r + 16 && hurt(BOSS.charge * hm, 'boss charge', e)) {
      B.hitP = true;
    }
    if (S.over) return;
    const o = M.obs.find(o => o.pillar && hyp(o.x - e.x, o.y - e.y) < e.r + o.r - 6);
    if (o) {
      breakPillar(o);
      B.line = null;
      B.st = 'crash';
      B.t = BOSS.crash;
      S.shake = 14;
      snd.slam();
      snd.toll();
      S.crashes = (S.crashes || 0) + 1;
      say('Stunned: he takes 50% more damage');
    } else if (ringPos(e, A.r - 34) || B.t <= 0) {
      B.line = null;
      S.shake = 8;
      snd.slam();
      if (--B.n > 0) {
        B.st = 'aim';
        B.t = .8;
      } else {
        stuck(B);
      }
    }
  },
  ring(e, B) {
    const ph = B.ph;
    const A = S.map.arena;
    const p = S.p;
    if (B.t <= 0) {
      const n = [7, 10, 14][ph];
      for (let i = 0; i < n; i++) {
        const q = i % 2 ? { x: p.x + rr(-260, 260), y: p.y + rr(-260, 260) } : bossAim(e, 1.1 + i * .17);
        if (!(i % 2)) {
          q.x += rr(-30, 30);
          q.y += rr(-30, 30);
        }
        ringPos(q, A.r - 20);
        const t = 1.05 + i * .17;
        B.haz.push({ x: q.x, y: q.y, r: 78, t, m: 1.05, d: BOSS.bell, n: 'falling bell', bell: 1 });
      }
      S.acts['falling bell'] = (S.acts['falling bell'] || 0) + n;
      walk(B);
    }
  },
  orbs(e, B) {
    const hm = harm();
    if (B.t <= 0) {
      const n = 12;
      for (let i = 0; i < n; i++) {
        const a = B.a + i * TAU / n;
        S.orbs.push({ x: e.x + Math.cos(a) * 30, y: e.y + Math.sin(a) * 30, vx: Math.cos(a) * 175, vy: Math.sin(a) * 175, t: 5, d: BOSS.orb * hm, n: 'boss orb', e });
      }
      S.acts['boss orb'] = (S.acts['boss orb'] || 0) + n;
      snd.orb();
      B.a += TAU / n / 2;
      if (--B.n > 0) {
        B.t = e.cast = .55;
      } else {
        stuck(B);
      }
    } else {
      e.cast = Math.max(.01, B.t);
    }
  },
  blink(e, B) {
    if (B.t <= 0) {
      B.st = 'frost';
      B.t = 1.1;
      S.tele.push({ k: 'frost', e, x: e.x, y: e.y, r: 190, t: 1.05, m: 1.05 });
      snd.freezing();
    }
  },
  frost(e, B) {
    if (B.t <= 0) {
      stuck(B);
    }
  }
};

export function bossStep(dt) {
  const M = S.map, A = M.arena, p = S.p, B = S.boss;
  if (!A) return;
  if (!B) {
    if (hyp(p.x - A.x, p.y - A.y) < A.r - 70) {
      startBoss();
    }
    return;
  }
  if (B.dead) return;
  const hm = harm(), e = B.e, ph = B.ph;
  B.t -= dt;
  bossHazards(B, dt);
  if (S.over) return;
  if (B.st == 'fall') {
    if (B.t <= 0) {
      const q = B.e = mob('boss', A.x, A.y, { boss: true, size: BOSS.size, r: BOSS.r });
      q.hp = q.max = BOSS.hp * (on('tough') ? 1.3 : 1);
      B.st = 'stuck';
      B.t = .9;
      puff(q.x, q.y, '#7fd6c8', 20);
      rise(8);
    }
    return;
  }
  if ((B.addT -= dt) <= 0) {
    B.addT = BOSS.addEvery;
    let n = 0;
    for (const o of S.E) {
      if (!o.boss && !o.dead) {
        n++;
      }
    }
    if (n < BOSS.adds[ph]) {
      rise(Math.min(BOSS.adds[ph] - n, 5 + ph * 2));
    }
  }
  if (ph < 2 && e.hp <= e.max * (2 - ph) / 3 && !(e.act && e.act.ph == 'air') && B.st != 'charge') {
    bossPhase(e);
    return;
  }
  const dx = p.x - e.x, dy = p.y - e.y, d = hyp(dx, dy) || 1;
  e.stun = B.st == 'stuck' || B.st == 'crash' ? Math.max(.01, B.t) : 0;
  if (DO[B.st]) {
    DO[B.st](e, B, dt, { dx, dy, d });
  } else if (B.t <= 0) {
    walk(B);
  }
  if (S.over) return;
  if (B.st != 'orbs') {
    e.cast = 0;
  }
  e.atk -= dt;
  if (d < e.r + 20 && e.atk <= 0 && (B.st == 'walk' || B.st == 'call' || B.st == 'ring') && hurt(BOSS.touch * hm, 'boss touch', e)) {
    e.atk = .7;
  }
}

function breakPillar(o) {
  const M = S.map;
  M.obs.splice(M.obs.indexOf(o), 1);
  for (let i = 0; i < 3; i++) {
    puff(o.x, o.y, i % 2 ? '#d9d6c3' : '#a7a492', 12);
  }
  S.fx.push({ k: 'ring', x: o.x, y: o.y, r: 110, t: .35, m: .35, c: '#f3ead8', fill: 1 });
  for (let j = 0; j < M.hh; j++) {
    for (let i = 0; i < M.w; i++) {
      const x = M.x0 + (i + .5) * CELL, y = M.y0 + (j + .5) * CELL;
      if (hyp(x - o.x, y - o.y) < 110 && M.sdf(x, y) < -14 && M.obs.every(q => hyp(q.x - x, q.y - y) > 36)) {
        M.walk[j * M.w + i] = 1;
      }
    }
  }
  S.flowT = 0;
}
