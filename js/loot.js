// Drops: XP, gold, hearts and items.
import { hyp, R, rr, TAU } from './core.js';
import { TUNE } from './tuning.js';
import { snd } from './sound.js';
import { effect } from './data/items.js';
import { heal } from './combat.js';
import { ev, slim } from './log.js';
import { recalc } from './run.js';
import { S } from './state.js';
import { drawBar, say } from './ui/hud.js';
import { constrain } from './world/paths.js';

export function drop(k, x, y, o) {
  if (k == 'xp' && S.drops.length > 260) {
    const d = S.drops.find(d => d.k == 'xp');
    if (d) {
      d.v += o.v;
      return;
    }
  }
  const a = R() * TAU, s = k == 'xp' ? rr(0, 40) : rr(60, 150);
  const d = { k, x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0, ...o };
  S.drops.push(d);
}

export function take(d) {
  if (d.k == 'xp') {
    S.xp += d.v * S.m.xp;
    snd.gem();
    while (S.xp >= S.need) {
      S.xp -= S.need;
      S.lvl++;
      S.need = TUNE.xpNeed(S.lvl);
      S.lvlq++;
    }
  } else if (d.k == 'gold') {
    S.gold += d.v;
    snd.gold();
  } else if (d.k == 'heal') {
    heal(d.v, 'elite drop');
  } else {
    snd.item();
    if (!S.items[d.it.slot]) {
      equip(d.it);
      ev('item', { ...slim(d.it), did: 'auto' });
      say(d.it.n[0] + d.it.n.slice(1), effect(d.it));
    } else {
      S.itemq.push(d.it);
    }
  }
}

export function equip(it) {
  const m = S.m.maxhp;
  S.items[it.slot] = it;
  recalc();
  S.p.hp = Math.min(S.m.maxhp, S.p.hp + Math.max(0, S.m.maxhp - m));
  drawBar();
}

export function moveDrops(dt) {
  const p = S.p;
  for (const d of S.drops) {
    d.t += dt;
    const dx = p.x - d.x, dy = p.y - d.y, q = hyp(dx, dy) || 1;
    if (d.t > .35 && (d.pull || q < TUNE.pickup)) {
      d.pull = true;
      const v = 300 + d.t * 160;
      d.x += dx / q * v * dt;
      d.y += dy / q * v * dt;
      if (q < 20 + v * dt) {
        d.got = true;
        take(d);
      }
    } else {
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vx *= .9;
      d.vy *= .9;
      constrain(d, 8);
    }
  }
  S.drops = S.drops.filter(d => !d.got);
}
