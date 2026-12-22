// Shrines, gates and the way out.
import { clamp, hyp, R, TAU } from '../core.js';
import { snd } from '../sound.js';
import { mkPack } from '../enemies/spawn.js';
import { leave } from '../run.js';
import { S } from '../state.js';
import { say } from '../ui/hud.js';

export function checkGoals(dt) {
  const p = S.p;
  for (const s of S.map.shrines) {
    if (!s.used) {
      if (hyp(p.x - s.x, p.y - s.y) < 62) {
        s.ch += dt;
        if (s.ch > 1.1) {
          s.used = true;
          const k = R() < .5 ? 'blue' : 'yellow', a = R() * TAU;
          mkPack(k, s.x + Math.cos(a) * 110, s.y + Math.sin(a) * 110, { mods: 2, rich: 2, rare: true });
          snd[k]();
          say('The shrine answers');
        }
      } else {
        s.ch = Math.max(0, s.ch - dt);
      }
    }
  }
  for (const g of S.map.gates) {
    g.rise = clamp(g.rise + (g.open ? -1.6 : 3) * dt, 0, 1);
  }
  if ((!S.map.arena || S.boss?.dead && S.t > S.boss.end + 1.6) && hyp(p.x - S.map.exit[0], p.y - S.map.exit[1]) < 60) {
    leave();
  }
}
