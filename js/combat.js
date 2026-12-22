// Damage in both directions, healing, deaths and the dodge.
import { hyp, K, K2, R, rr, TAU } from './core.js';
import { TUNE } from './tuning.js';
import { snd } from './sound.js';
import { makeItem } from './data/items.js';
import { BOSS, bossDown, bossFloor } from './enemies/boss.js';
import { populate } from './enemies/spawn.js';
import { shatter } from './evolutions.js';
import { ev, save } from './log.js';
import { drop } from './loot.js';
import { dep, inp, off, on, S, threat } from './state.js';
import { drawRoad, say } from './ui/hud.js';
import { finish } from './ui/screens.js';

export const healMul = () => on('wither') ? .5 : 1;

export const healed = (v, k) => {
  if (k != 'pool') {
    v *= healMul();
  }
  const a = Math.min(v, S.m.maxhp - S.p.hp);
  if (a > 0) {
    S.p.hp += a;
    S.healed[k] = (S.healed[k] || 0) + a;
  }
};

export const heal = (v, k) => {
  healed(v, k);
  S.num.push({ x: S.p.x, y: S.p.y, z: 60, v: '+' + Math.round(v * healMul()), t: .8, g: 1 });
};

// o.src = which power (for the log), o.raw = no crit or on-hit effects, o.flat = damage bonuses already included
export function hit(e, d, o = {}) {
  if (e.dead || !(d > 0)) return;
  e.sleep = false;
  if (!o.flat) {
    d *= S.m.dmg * rr(.9, 1.1);
  }
  let c = false;
  if (!o.raw && R() < S.m.crit) {
    d *= 2;
    c = true;
  }
  if (S.m.brittle && e.slow > 0 && !o.flat) {
    d *= 1 + S.m.brittle;
  }
  if (S.m.reap && !o.flat && hyp(e.x - S.p.x, e.y - S.p.y) < 170) {
    d *= 1 + S.m.reap;
  }
  if (e.boss) {
    if (S.boss.st == 'crash') {
      d *= BOSS.soft;
    }
    d = Math.min(d, e.hp - bossFloor(e));
    if (d <= 0) return;
  }
  const k = o.src || 'other', w = Math.min(d, Math.max(0, e.hp));
  S.dealt[k] = (S.dealt[k] || 0) + w;
  S.win += w;
  e.hp -= d;
  e.flash = .09;
  if (!o.raw) {
    snd.hit();
  }
  if (S.num.length < 70 && (d >= 1)) {
    S.num.push({ x: e.x + rr(-8, 8), y: e.y, z: 34 * e.size, v: Math.round(d), t: .6, c });
  }
  if (S.m.ignite && !o.raw) {
    e.burn = 2.5;
    e.bd = Math.max(e.bd, d * S.m.ignite);
  }
  if (o.kx && !e.elite && !e.boss) {
    e.kx += o.kx;
    e.ky += o.ky;
  }
  if (e.hp <= 0) {
    die(e, o);
  }
}

function die(e, o = {}) {
  e.dead = true;
  S.kills++;
  if (e.boss) return bossDown(e);
  puff(e.x, e.y, e.elite == 'blue' ? '#5aa9ff' : e.elite ? '#ffd23f' : '#a5505a', e.elite ? 16 : 6);
  if (e.xp) {
    drop('xp', e.x, e.y, { v: Math.round(e.xp * TUNE.xpMap(off())) });
  }
  if (S.evo.frost && e.slow > 0) {
    shatter(e);
  }
  if (S.m.volatile && !e.elite && o.src != 'volatile') {
    const v = S.m.volatile;
    S.later.push({ t: .12, f: () => blast(e.x, e.y, 75 * S.m.area, v, '#ff9a4a', { raw: 1, src: 'volatile' }) });
  }
  if (e.elite) {
    const p = e.pack;
    p.alive--;
    S.elites++;
    for (let i = 0; i < (p.kind == 'blue' ? 2 : 7); i++) {
      drop('gold', e.x, e.y, { v: Math.round(rr(3, 6) * (1 + dep()) * S.m.gold * (p.rich || 1)) });
    }
    if (S.m.harvest) {
      heal(S.m.harvest, 'item');
    }
    if (p.alive <= 0) {
      const won = R() < TUNE.itemChance * (on('luck') ? 2 : 1);
      ev('pack', { kind: p.kind, mods: p.mods, src: p.src, secs: p.t0 ? +(S.t - p.t0).toFixed(1) : 0, item: won, hp: Math.round(S.p.hp) });
      if (won) {
        drop('item', e.x, e.y, { it: makeItem(p.rare) });
      }
      drop('heal', e.x, e.y, { v: p.kind == 'blue' ? 8 : 20 });
      if (p.gate) {
        p.gate.open = true;
        if (p.t0) {
          S.fights.push(S.t - p.t0);
        }
        snd.gate();
        say('The gate falls. You gain a level');
        save();
        S.lvl++;
        S.need = TUNE.xpNeed(S.lvl);
        S.lvlq++;
        populate(p.gate.n + 1);
        drawRoad();
        S.flowT = 0;
      }
    }
  }
}

export function puff(x, y, c, n) {
  if (S.fx.length > 260) return;
  for (let i = 0; i < n; i++) {
    const a = R() * TAU, s = rr(40, 170);
    S.fx.push({ k: 'p', x, y, z: rr(8, 26), vx: Math.cos(a) * s, vy: Math.sin(a) * s, vz: rr(40, 150), t: .5, c });
  }
}

export function blast(x, y, r, d, c, o = {}) {
  S.fx.push({ k: 'ring', x, y, r, t: .3, m: .3, c, fill: 1 });
  for (const e of S.E) {
    if (!e.dead && hyp(e.x - x, e.y - y) < r + e.r) {
      if (o.stun && !e.boss) {
        e.stun = o.stun;
      }
      if (o.push) {
        const l = hyp(e.x - x, e.y - y) || 1;
        o.kx = (e.x - x) / l * o.push;
        o.ky = (e.y - y) / l * o.push;
      }
      hit(e, d, o);
    }
  }
}
export const dashCd = () => TUNE.dashCd * (on('heavy') ? 1.6 : 1) * (on('light') ? .5 : 1);

// p.dn = dodges ready, p.dcd = time until the next one is back
export function dash() {
  const p = S.p;
  if (S.modal || S.over || p.dn < 1 || p.dash > 0) return false;
  let x = inp.x, y = inp.y;
  if (hyp(x, y) < .05) {
    x = p.lx ?? 1;
    y = p.ly ?? 0;
  }
  const wx = (x / K + y / K2) / 2, wy = (y / K2 - x / K) / 2, m = hyp(wx, wy) || 1;
  p.dx = wx / m;
  p.dy = wy / m;
  p.dash = TUNE.dashTime;
  p.dn = Math.min(p.dn, S.m.dashes) - 1;
  if (!(p.dcd > 0)) {
    p.dcd = p.dcm = dashCd();
  }
  p.saved = false;
  p.slow = 0;
  S.dashes++;
  snd.dash();
  return true;
}

export function hurt(d, src, e) {
  const p = S.p;
  if (p.dash > 0 && !S.over) {
    if (!p.saved && src) {
      p.saved = true;
      S.dodged[src] = (S.dodged[src] || 0) + 1;
    }
    return false;
  }
  if (p.inv > 0 || S.over) return false;
  d = Math.max(1, d * TUNE.hurt * (e && e.smoke > S.t ? .78 - .035 * (S.pow.smoke || 0) : 1) * (on('frail') ? 1.25 : 1) - S.m.arm - (S.m.pall && S.pow.smoke ? Math.min(8, (S.smN || 0) * S.m.pall) : 0));
  p.hp -= d;
  p.inv = .32;
  S.taken[src] = (S.taken[src] || 0) + d;
  S.hits[src] = (S.hits[src] || 0) + 1;
  S.lastHit = src;
  if (S.m.spite && S.t > (S.spT || 0)) {
    const v = S.m.spite;
    S.spT = S.t + 1;
    S.later.push({ t: .01, f: () => blast(p.x, p.y, 150, v, '#ff4d6d', { raw: 1, src: 'spite', push: 420 }) });
  }
  S.shake = 7;
  snd.hurt();
  if (p.hp <= 0 && S.wind > 0) {
    S.wind--;
    p.hp = S.m.maxhp * .5;
    p.inv = 2;
    ev('wind', {});
    S.later.push({ t: .01, f: () => blast(p.x, p.y, 260, 40 * threat(), '#f3ead8', { raw: 1, src: 'second wind', push: 700 }) });
    snd.level();
    say('Second wind');
  }
  if (p.hp <= 0) {
    p.hp = 0;
    finish(false);
  }
  return true;
}
