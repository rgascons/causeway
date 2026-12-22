// The player's own movement: walking, dashing and how far they have come.
import { hyp, K, K2 } from './core.js';
import { TUNE } from './tuning.js';
import { dashCd, healed } from './combat.js';
import { inp, S } from './state.js';
import { constrain, flow, progress } from './world/paths.js';

export function moveHero(dt) {
  const p = S.p;
  p.inv -= dt;
  p.slow -= dt;
  healed(S.m.regen * dt, 'regen');
  let ix = inp.x, iy = inp.y, l = hyp(ix, iy);
  if (l > .05) {
    let wx = (ix / K + iy / K2) / 2, wy = (iy / K2 - ix / K) / 2;
    const m = hyp(wx, wy), v = TUNE.playerSpeed * S.m.spd * (p.slow > 0 ? .5 : 1);
    p.x += wx / m * v * dt;
    p.y += wy / m * v * dt;
    p.walk += dt * 11;
    S.wakeD += v * dt;
    S.runD = (S.runD || 0) + v * dt;
    if (Math.abs(ix) > .1) {
      p.face = ix > 0 ? 1 : -1;
    }
  } else {
    p.walk = 0;
  }
  if (l > .05) {
    p.lx = ix;
    p.ly = iy;
  }
  p.vx = (p.x - (p.ox ?? p.x)) / dt;
  p.vy = (p.y - (p.oy ?? p.y)) / dt;
  if (p.dn < S.m.dashes) {
    p.dcd -= dt;
    if (p.dcd <= 0) {
      p.dn++;
      p.dcd = p.dn < S.m.dashes ? (p.dcm = dashCd()) : 0;
    }
  } else {
    p.dn = S.m.dashes;
    p.dcd = 0;
  }
  if (p.dash > 0) {
    p.dash -= dt;
    p.x += p.dx * TUNE.dashSpeed * dt;
    p.y += p.dy * TUNE.dashSpeed * dt;
    S.fx.push({ k: 'ghost', x: p.x, y: p.y, t: .22, m: .22, f: p.face < 0 });
  }
  constrain(p, 15);
  p.ox = p.x;
  p.oy = p.y;
  S.prog = progress();
  S.best = Math.max(S.best, S.prog);
  if ((S.flowT -= dt) <= 0) {
    S.flowT = .22;
    flow();
  }
}
