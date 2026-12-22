// Marked spots that go off after a moment, and burning ground.
import { hyp } from '../core.js';
import { TUNE } from '../tuning.js';
import { MODS } from '../data/modifiers.js';
import { hit, hurt, puff } from '../combat.js';
import { harm, S } from '../state.js';
import { constrain } from './paths.js';

// blinks and freezing bursts, from elites and the boss
export function moveTelegraphs(dt) {
  const p = S.p;
  for (const q of S.tele) {
    q.t -= dt;
    if (q.k == 'frost' && !q.e.dead) {
      q.x = q.e.x;
      q.y = q.e.y;
    }
    if (q.t <= 0) {
      if (q.k == 'frost') {
        S.fx.push({ k: 'ring', x: q.x, y: q.y, r: q.r, t: .3, m: .3, c: '#9be8ff', fill: 1 });
        if (hyp(p.x - q.x, p.y - q.y) < q.r && hurt(17 * harm(), 'freezing burst')) {
          p.slow = 1.6;
        }
      } else if (!q.e.dead) {
        puff(q.e.x, q.e.y, MODS.blinking.c, 8);
        q.e.x = q.x;
        q.e.y = q.y;
        constrain(q.e, 20);
        puff(q.x, q.y, MODS.blinking.c, 8);
        S.fx.push({ k: 'ring', x: q.x, y: q.y, r: q.r, t: .25, m: .25, c: MODS.blinking.c, fill: 1 });
        if (hyp(p.x - q.x, p.y - q.y) < q.r) {
          hurt(13 * harm(), 'blink strike');
        }
      }
      if (S.over) return;
    }
  }
  S.tele = S.tele.filter(q => q.t > 0);
}

// fire left by burning elites (hurts you) or by your own powers (hurts them)
export function burnGround(dt) {
  const p = S.p;
  for (const q of S.patch) {
    q.t -= dt;
    if (q.mine) {
      q.k = (q.k || 0) - dt;
      if (q.k <= 0) {
        q.k = .4;
        for (const e of S.E) {
          if (!e.dead && hyp(e.x - q.x, e.y - q.y) < q.r + e.r * .6 && (e.wk || 0) < S.t) {
            e.wk = S.t + .38;
            hit(e, q.d * .4, { raw: 1, src: q.src || 'wake' });
          }
        }
      }
    } else if (hyp(p.x - q.x, p.y - q.y) < q.r && S.t > (p.fireT || 0) && hurt(12 * harm(), 'burning ground')) {
      p.fireT = S.t + TUNE.fireEvery;
    }
    if (S.over) return;
  }
  S.patch = S.patch.filter(q => q.t > 0);
}
