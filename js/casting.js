// What each power does when it fires.
import { hyp, pick, R, rr, TAU } from './core.js';
import { tone } from './sound.js';
import { blast, hit, puff } from './combat.js';
import { cometTrail, freeze, reaperPull, stormBell } from './evolutions.js';
import { S } from './state.js';

export const near = (x, y, r, n, skip) => {
  const o = [];
  for (const e of S.E) {
    if (!e.dead && !(skip && skip.has(e))) {
      const d = hyp(e.x - x, e.y - y);
      if (d < r) {
        o.push([d, e]);
      }
    }
  }
  o.sort((a, b) => a[0] - b[0]);
  return o.slice(0, n).map(v => v[1]);
};

const CAST = {
  bolt: {
    cd: r => .66 - .025 * r,
    f(r) {
      const p = S.p, n = 1 + (r / 3 | 0), T = near(p.x, p.y, 470, n);
      if (!T.length) return false;
      for (let i = 0; i < n; i++) {
        const e = T[i % T.length];
        const a = Math.atan2(e.y - p.y, e.x - p.x) + (i >= T.length ? rr(-.3, .3) : 0);
        S.shots.push({ x: p.x, y: p.y, vx: Math.cos(a) * 560, vy: Math.sin(a) * 560, t: 1, d: 14 + 3 * r, pierce: r / 4 | 0, hit: new Set(), fork: S.m.fork, trail: S.evo.bolt ? 0 : null });
      }
    }
  },
  frost: {
    cd: r => 3.7 - .2 * r,
    f(r) {
      const p = S.p, rad = (125 + 14 * r) * S.m.area;
      if (!near(p.x, p.y, rad, 1).length) return false;
      S.fx.push({ k: 'ring', x: p.x, y: p.y, r: rad, t: .4, m: .4, c: '#9be8ff' });
      for (const e of near(p.x, p.y, rad, 999)) {
        e.slow = 2.2;
        if (S.evo.frost) {
          freeze(e);
        }
        hit(e, 9 + 3.5 * r, { src: 'frost' });
      }
    }
  },
  chain: {
    cd: r => 2.1 - .11 * r,
    f(r) {
      const p = S.p, seen = new Set();
      let x = p.x, y = p.y, n = 2 + r, first = 360, any = false;
      const pts = [[x, y]];
      while (n--) {
        const e = near(x, y, first, 1, seen)[0];
        if (!e) break;
        first = 190 * S.m.area;
        any = true;
        seen.add(e);
        x = e.x;
        y = e.y;
        pts.push([x, y]);
        hit(e, 13 + 3 * r, { src: 'chain' });
      }
      if (!any) return false;
      S.fx.push({ k: 'arc', pts, t: .18, m: .18 });
    }
  },
  stars: {
    cd: r => 2.8 - .16 * r,
    f(r) {
      const p = S.p, T = near(p.x, p.y, 420, 40);
      if (!T.length) return false;
      for (let i = 0; i < 1 + (r / 3 | 0); i++) {
        const e = pick(T);
        const rad = (70 + 4 * r) * S.m.area;
        const x = e.x + rr(-20, 20);
        const y = e.y + rr(-20, 20);
        S.fx.push({ k: 'bell', x, y, r: rad, t: .5 + i * .12, m: .5 + i * .12 });
        S.later.push({ t: .5 + i * .12, f: () => {
            blast(x, y, rad, 24 + 6 * r, '#ffd98a', { src: 'stars', stun: S.m.toll });
            tone(160, .25, 'triangle', .06, 90, 'bell', .1);
            if (S.evo.stars) {
              stormBell(x, y);
            }
          } });
      }
    }
  }
};
export const smokeR = r => (98 + 10 * r) * S.m.area;

export function castAll(dt) {
  for (const k in CAST) {
    const r = S.pow[k];
    if (!r) continue;
    S.cd[k] = (S.cd[k] || 0) - dt;
    if (S.cd[k] <= 0) {
      if (CAST[k].f(r) === false) {
        S.cd[k] = .12;
        continue;
      }
      S.cd[k] = CAST[k].cd(r) * S.m.cd * (S.m.grit && S.p.hp < S.m.maxhp * .4 ? 1 / (1 + S.m.grit) : 1);
      if (S.m.echo && R() < S.m.echo) {
        S.later.push({ t: .2, f: () => CAST[k].f(r) });
      }
    }
  }
  let r = S.pow.blades;
  if (r) {
    const big = S.evo.blades; // Reaper's wheel
    const n = 1 + (r + 1 >> 1), rad = (78 + 5 * r) * S.m.area * (big ? 1.25 : 1), reach = big ? 40 : 24;
    S.ang += dt * 2.7;
    S.bl = [];
    for (let i = 0; i < n; i++) {
      const a = S.ang + i * TAU / n, x = S.p.x + Math.cos(a) * rad, y = S.p.y + Math.sin(a) * rad;
      S.bl.push([x, y, a]);
      for (const o of S.orbs) {
        if (o.t > 0 && hyp(o.x - x, o.y - y) < reach + 10) {
          o.t = 0;
          puff(o.x, o.y, '#ff7ad9', 6);
          S.cut = (S.cut || 0) + 1;
        }
      }
      for (const e of S.E) {
        if (!e.dead && e.orb < S.t && hyp(e.x - x, e.y - y) < e.r + reach) {
          e.orb = S.t + .42 * S.m.cd;
          hit(e, (9 + 5 * r) * (big ? 1.4 : 1), { src: 'blades', kx: Math.cos(a) * 120, ky: Math.sin(a) * 120 });
        }
      }
    }
  }
  r = S.pow.smoke;
  if (r) {
    S.smR = smokeR(r);
    if ((S.smT2 = (S.smT2 || 0) - dt) <= 0) {
      S.smT2 = .4 * S.m.cd;
      S.smN = 0;
      for (const e of S.E) {
        if (!e.dead && hyp(e.x - S.p.x, e.y - S.p.y) < S.smR + e.r * .6) {
          S.smN++;
          e.smoke = S.t + .7;
          hit(e, 4 + (r + (r >> 1)) * 2.3, { src: 'smoke' });
        }
      }
    }
  }
  if (S.evo.blades && S.pow.smoke) {
    reaperPull(dt);
  }
  if (S.m.stride && S.runD > 650) {
    S.runD = 0;
    blast(S.p.x, S.p.y, 140 * S.m.area, S.m.stride, '#ffe9b0', { raw: 1, src: 'stride', push: 260 });
  }
  r = S.pow.wake;
  if (r && S.wakeD > 52) {
    S.wakeD = 0;
    S.patch.push({ x: S.p.x, y: S.p.y, r: (32 + 2 * r) * S.m.area, t: 2.3 + .2 * r, d: 15 + 4 * r, mine: 1 });
  }
}

export function moveShots(dt) {
  for (const s of S.shots) {
    s.t -= dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (s.trail != null) {
      cometTrail(s, dt);
    }
    for (const e of S.E) {
      if (!e.dead && !s.hit.has(e) && hyp(e.x - s.x, e.y - s.y) < e.r + 11) {
        s.hit.add(e);
        hit(e, s.d, { src: s.src || 'bolt', kx: s.vx * .22, ky: s.vy * .22 });
        if (s.fork) {
          const f = s.fork;
          s.fork = 0;
          const a = Math.atan2(s.vy, s.vx);
          for (const o of [-.5, .5]) {
            S.shots.push({ x: s.x, y: s.y, vx: Math.cos(a + o) * 560, vy: Math.sin(a + o) * 560, t: .45, d: s.d * f, pierce: 0, hit: new Set(s.hit) });
          }
        }
        if (s.pierce-- <= 0) {
          s.t = 0;
          break;
        }
      }
    }
  }
  S.shots = S.shots.filter(s => s.t > 0);
}
