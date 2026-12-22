// Where monsters and elite packs come from.
import { clamp, pick, R, rr, TAU } from '../core.js';
import { TUNE } from '../tuning.js';
import { snd } from '../sound.js';
import { modSet, yellowMods } from '../data/modifiers.js';
import { H, scr, W } from '../draw/view.js';
import { dep, harm, off, on, S, th, threat } from '../state.js';
import { say } from '../ui/hud.js';
import { CELL } from '../world/map.js';
import { constrain, progress } from '../world/paths.js';

export const GUARDS = [[['blue', 1], ['yellow', 1], ['blue', 2], ['yellow', 2]], [['yellow', 2], ['blue', 2], ['yellow', 2], ['yellow', 3]], [['blue', 2], ['yellow', 3], ['blue', 3], ['yellow', 3]],
  [['yellow', 3], ['blue', 3], ['yellow', 3], ['yellow', 4]], [['blue', 3], ['yellow', 3], ['yellow', 4]]]; // the boss takes the place of the last gate

export const guardLvl = (m, n, k) => m ? TUNE.threat(m + (n + 1) * .24) * (k == 'blue' ? 1.3 : 1) * TUNE.guard : TUNE.guard1[n];

// each stretch between gates is stocked once: groups waiting ahead, plus a limited reserve that ambushes you
export function populate(z) {
  const M = S.map;
  const a = z ? M.gates[z - 1].at + 260 : 520;
  const b = (M.gates[z]?.at ?? M.len) - 230;
  S.zone = z;
  S.pool = TUNE.ambush(z + off());
  S.roam = TUNE.roamPerZone;
  S.linger = 0;
  for (let n = TUNE.waiting(z + off()); n > 0;) {
    const at = rr(a, b);
    const i = clamp(M.cum.findIndex(c => c > at) - 1, 0, M.P.length - 2);
    const t = (at - M.cum[i]) / (M.cum[i + 1] - M.cum[i]);
    const A = M.P[i];
    const B = M.P[i + 1];
    const c = Math.min(n, rr(5, 10) | 0);
    const w = R();
    n -= c;
    const x = A[0] + (B[0] - A[0]) * t + rr(-110, 110);
    const y = A[1] + (B[1] - A[1]) * t + rr(-110, 110);
    const k = z + off() > 0 && w < .16 ? 'brute' : w < .42 ? 'runner' : 'grunt';
    for (let q = 0; q < (k == 'brute' ? Math.ceil(c / 3) : c); q++) {
      const e = mob(k, x + rr(-60, 60), y + rr(-60, 60), { sleep: true });
      e.hp = e.max = BASE[k].hp * th(at / M.len + off());
      constrain(e, e.r);
    }
    for (let q = on('choir') ? 3 : 1; q-- > 0;) {
      if (z + off() > 0 && R() < (on('choir') ? .6 : .35)) {
        const e = mob('acolyte', x + rr(-60, 60), y + rr(-60, 60), { sleep: true });
        e.hp = e.max = BASE.acolyte.hp * th(at / M.len + off());
        constrain(e, e.r);
      }
    }
  }
}

const BASE = {
  grunt: { hp: 14, spd: 80, dmg: 7, r: 15, xp: 1 }, runner: { hp: 9, spd: 132, dmg: 5, r: 12, xp: 1 }, brute: { hp: 60, spd: 62, dmg: 13, r: 24, xp: 5 }, acolyte: { hp: 18, spd: 74, dmg: 8, r: 14, xp: 2 }, boss: { hp: 1, spd: 100, dmg: 11, r: 44, xp: 0 }
};

export function mob(k, x, y, o = {}) {
  const b = BASE[k], hp = b.hp * threat();
  const e = {
    k, x, y, hp, max: hp, spd: b.spd * rr(.9, 1.1), dmg: b.dmg * harm(), r: b.r, xp: b.xp, size: 1, atk: 0, slow: 0, burn: 0, bd: 0, flash: 0, orb: 0, ph: R() * TAU, kx: 0, ky: 0, ...o
  };
  S.E.push(e);
  return e;
}

export function mkPack(kind, x, y, o = {}) {
  const mods = (kind == 'yellow' ? yellowMods : modSet)(Math.min(4, (o.mods || 1) + (on('zeal') ? 1 : 0)));
  const pack = { kind, mods, alive: 0, gate: o.gate, rich: o.rich, src: o.gate ? 'gate' : o.rich ? 'shrine' : 'roam', rare: kind == 'yellow' || o.rare };
  const T = o.gate ? o.lvl * 1.35 * (on('tough') ? 1.3 : 1) : threat();
  const add = (k, mul, size, d) => {
    const e = mob(k, x + rr(-d, d), y + rr(-d, d), { elite: kind, pack, mods, size, sleep: o.sleep, fc: rr(2, 4), bc: rr(1.5, 4), tr: 0 });
    e.hp = e.max = BASE[k].hp * T * mul;
    e.r = BASE[k].r * size * .9;
    e.dmg *= 1.25;
    e.xp = kind == 'blue' ? 6 : 28;
    pack.alive++;
    return e;
  };
  if (kind == 'blue') {
    const k = pick(S.zone + off() > 0 || o.gate && o.gate.n > 1 ? ['grunt', 'runner', 'acolyte'] : ['grunt', 'runner']);
    for (let i = 0; i < 4; i++) {
      add(k, (k == 'runner' ? 9 : k == 'grunt' ? 7 : 5) * (1 + Math.min(1, off()) * .35), 1.45, 60);
    }
  } else {
    const big = add('brute', 6, 1.5, 5);
    big.spd = 92 * rr(.95, 1.05);
    big.calls = 2;
    for (let i = 0; i < 5; i++) {
      mob('grunt', x + rr(-90, 90), y + rr(-90, 90), { sleep: o.sleep });
    }
  }
  return pack;
}

export function spot(maxD = 30, dir = 1) {
  const M = S.map;
  for (let n = 0; n < 60; n++) {
    const k = M.q[R() * M.qn | 0];
    if (M.dist[k] > maxD) continue;
    const x = M.x0 + (k % M.w + .5) * CELL;
    const y = M.y0 + ((k / M.w | 0) + .5) * CELL;
    const [a, b] = scr(x, y);
    if ((a < -50 || a > W + 50 || b < -40 || b > H + 90) && (n > 45 || (progress(x, y) - S.prog) * dir > 0)) return [x, y];
  }
  return null;
}

export function director(dt) {
  S.credits += dt * TUNE.creditRate(S.best);
  S.dry += dt;
  S.dirT = (S.dirT || 0) - dt;
  if (S.dirT > 0) return;
  S.dirT = 1;
  const roam = new Set();
  let guard = false;
  for (const e of S.E) {
    if (e.elite && !e.sleep) {
      if (e.pack.gate) {
        guard = true;
      }
      roam.add(e.pack);
    }
  }
  if (roam.size >= 2 || guard || S.roam <= 0) return;
  const price = S.want == 'blue' ? TUNE.bluePrice : TUNE.yellowPrice;
  const force = S.dry > TUNE.dryLimit;
  if (force || (S.credits >= price && R() < .35)) {
    const q = spot(26);
    if (!q) return;
    S.roam--;
    S.credits = Math.max(0, S.credits - price);
    S.dry = 0;
    mkPack(S.want, q[0], q[1], { mods: S.want == 'blue' ? (dep() > .5 ? 2 : 1) : (dep() > .4 ? 3 : 2) });
    snd[S.want]();
    say(S.want == 'blue' ? 'A blue pack hunts you' : 'A yellow elite hunts you');
    S.want = R() < .62 ? 'blue' : 'yellow';
  }
}
