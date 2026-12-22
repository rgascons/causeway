// Keeps the horde coming, and moves every monster.
import { hyp, R, rr } from '../core.js';
import { TUNE } from '../tuning.js';
import { snd } from '../sound.js';
import { MODS } from '../data/modifiers.js';
import { hit, hurt } from '../combat.js';
import { modsTick, runAttack, shooter, tryAttack } from './attacks.js';
import { fighting } from './boss.js';
import { mob, spot } from './spawn.js';
import { off, on, S } from '../state.js';
import { say } from '../ui/hud.js';
import { constrain, steer } from '../world/paths.js';

// each stretch between gates has a limited reserve; it comes at you in groups
export function spawnHorde(dt) {
  if (S.best > S.mark + .012) {
    S.mark = S.best;
    S.linger = 0;
  } else {
    S.linger += dt;
  }
  const late = S.linger - TUNE.lingerAfter;
  let alive = 0, low = 0;
  for (const e of S.E) {
    if (!e.elite && !e.sleep) {
      e.drowned ? low++ : alive++;
    }
  }
  if (!fighting() && !S.boss && (S.spawnT -= dt) <= 0) {
    S.spawnT = .55;
    const want = Math.min(TUNE.hordeMax, TUNE.horde(S.best + off() * .4));
    if (S.pool > 0 && alive < want) {
      const q = spot(28, R() < .75 ? 1 : -1);
      if (q) {
        const n = Math.min(S.pool, want - alive, rr(4, 9)) | 0;
        const z = R();
        const k = S.zone + off() > 0 && z < .12 ? 'brute' : S.zone + off() > 0 && z > .9 ? 'acolyte' : S.t > 15 && z < .42 ? 'runner' : 'grunt';
        const c = k == 'brute' || k == 'acolyte' ? Math.min(2, n) : n;
        S.pool -= c;
        for (let i = 0; i < c; i++) {
          const e = mob(k, q[0] + rr(-45, 45), q[1] + rr(-45, 45));
          constrain(e, e.r);
        }
      }
    }
    // nothing left to earn here: the drowned climb out behind you, tougher the longer you stay, worth nothing
    if (late > 0 && low < Math.min(70, 6 + late * 1.1)) {
      if (!S.warned || S.t - S.warned > 40) {
        S.warned = S.t;
        say('The drowned are rising. Move on');
      }
      const q = spot(24, -1);
      if (q) {
        for (let i = 0; i < 4; i++) {
          const e = mob(R() < .4 ? 'runner' : 'grunt', q[0] + rr(-45, 45), q[1] + rr(-45, 45), { xp: 0, drowned: true });
          e.hp = e.max *= 1 + late / 25;
          e.dmg *= 1 + late / 60;
          constrain(e, e.r);
        }
      }
    }
  }
}

// monsters push each other apart so they do not stack up; G = who is in which 44-unit square
function spread(e, G) {
  const gx = e.x / 44 | 0, gy = e.y / 44 | 0;
  for (let i = -1; i < 2; i++) {
    for (let j = -1; j < 2; j++) {
      const a = G.get((gx + i) * 7919 + gy + j);
      if (a) {
        for (const o of a) {
          if (o !== e) {
            const ox = e.x - o.x, oy = e.y - o.y, m = (e.r + o.r) * .85, q = ox * ox + oy * oy;
            if (q < m * m && q > .01) {
              const s = Math.sqrt(q), f = (m - s) * .25 * (o.r > e.r ? 1.4 : .6);
              e.x += ox / s * f;
              e.y += oy / s * f;
            }
          }
        }
      }
    }
  }
}

function touch(e, d) {
  if (d < e.r + 20 && e.atk <= 0 && !(e.stun > 0)) {
    e.atk = .7;
    if (hurt(e.dmg, (e.elite ? e.elite + ' ' : e.drowned ? 'drowned ' : '') + e.k, e) && e.elite && e.mods.includes('leeching')) {
      e.hp = Math.min(e.max, e.hp + e.max * (e.elite == 'yellow' ? .08 : .25));
      snd.leeching();
      S.fx.push({ k: 'ring', x: e.x, y: e.y, r: 60, t: .4, m: .4, c: MODS.leeching.c });
      S.num.push({ x: e.x, y: e.y, z: 70, v: 'healed', t: .8, c: 1 });
    }
  }
}

export function moveEnemies(dt) {
  const p = S.p;
  const G = new Map();
  for (const e of S.E) {
    const k = (e.x / 44 | 0) * 7919 + (e.y / 44 | 0);
    const a = G.get(k);
    a ? a.push(e) : G.set(k, [e]);
  }
  for (const e of S.E) {
    if (e.dead) continue;
    const dx = p.x - e.x, dy = p.y - e.y, d = hyp(dx, dy) || 1;
    e.flash -= dt;
    e.slow -= dt;
    e.atk -= dt;
    if (e.burn > 0) {
      e.burn -= dt;
      e.bt = (e.bt || 0) - dt;
      if (e.bt <= 0) {
        e.bt = .5;
        hit(e, e.bd, { raw: 1, flat: 1, src: 'burn' });
        if (e.dead) continue;
      }
    }
    if (e.boss) continue;
    if (e.sleep) {
      if (d < 430) {
        e.sleep = false;
      } else continue;
    }
    if (d > 1350) {
      if (!e.elite) {
        e.dead = true;
        if (!e.drowned) {
          S.pool++;
        }
        continue;
      }
      if (!e.pack.gate) {
        const q = spot();
        if (q) {
          e.x = q[0];
          e.y = q[1];
        }
        continue;
      }
    }
    e.lc = (e.lc ?? rr(.5, 3)) - dt;
    tryAttack(e, d);
    if (e.act) {
      runAttack(e, dt);
      constrain(e, Math.min(e.r, 20));
      if (S.over) return;
      if (e.elite) {
        modsTick(e, d, dt);
      }
      continue;
    }
    let v = e.spd * (e.slow > 0 ? .5 : 1) * (on('swift') ? 1.2 : 1);
    let mx = dx / d, my = dy / d;
    if (d > 150) {
      const s = steer(e);
      if (s) {
        mx = s[0];
        my = s[1];
      }
    }
    if (e.k == 'acolyte') {
      const g = shooter(e, d, dt);
      if (g < 0) {
        mx = -dx / d;
        my = -dy / d;
      } else if (!g) {
        v = 0;
      }
    }
    if (e.stun > 0) {
      e.stun -= dt;
      v = 0;
    }
    if (d < e.r + 13) {
      v = 0;
    }
    e.x += mx * v * dt + e.kx * dt;
    e.y += my * v * dt + e.ky * dt;
    e.kx *= .86;
    e.ky *= .86;
    e.ph += dt * v * .09;
    spread(e, G);
    constrain(e, Math.min(e.r, 20));
    touch(e, d);
    if (S.over) return;
    if (e.elite) {
      if (!e.pack.t0) {
        e.pack.t0 = S.t;
      }
      modsTick(e, d, dt);
    }
  }
  S.E = S.E.filter(e => !e.dead);
}
