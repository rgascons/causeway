// Evolved powers: when they are offered, and what they add.
import { hyp, R, TAU } from './core.js';
import { snd } from './sound.js';
import { EVO, EVO_RANK } from './data/evolutions.js';
import { POW } from './data/powers.js';
import { near, smokeR } from './casting.js';
import { hit, puff } from './combat.js';
import { S } from './state.js';
import { say } from './ui/hud.js';

// powers that could evolve right now
export const evoReady = () => Object.keys(EVO).filter(k => !S.evo[k] && (S.pow[k] || 0) >= EVO_RANK && S.pow[EVO[k].with]);

// the line on a power's card that says what it could lead to
export function evoHint(k) {
  if (EVO[k] && !S.evo[k]) {
    return `Rank ${EVO_RANK} with ${POW[EVO[k].with].n}: ${EVO[k].n}`;
  }
  const base = Object.keys(EVO).find(b => EVO[b].with == k && S.pow[b] && !S.evo[b]);
  return base ? `Lets ${POW[base].n} evolve at rank ${EVO_RANK}` : '';
}

export function evolve(k) {
  const p = S.p;
  S.evo[k] = true;
  S.shake = 10;
  snd.evolve();
  for (let i = 0; i < 3; i++) {
    S.fx.push({ k: 'ring', x: p.x, y: p.y, r: 130 + i * 90, t: .4 + i * .12, m: .4 + i * .12, c: POW[k].c });
  }
  say(EVO[k].n, `${POW[k].n} evolved`);
}

// Storm bells: lightning from where a bell landed, as strong as your Arc chain
export function stormBell(x, y) {
  const r = S.pow.chain || 1;
  for (const e of near(x, y, 230 * S.m.area, 5 + (r >> 1))) {
    S.fx.push({ k: 'arc', pts: [[x, y], [e.x, e.y]], t: .2, m: .2 });
    hit(e, 10 + 2.4 * r, { src: 'storm' });
  }
}

// Reaper's wheel: drags monsters in from outside the smoke
export const pullR = () => smokeR(S.pow.smoke) * 1.7;

export function reaperPull(dt) {
  const p = S.p, far = pullR(), close = smokeR(S.pow.smoke) * .55;
  for (const e of S.E) {
    if (e.dead || e.boss || e.sleep || e.act) continue;
    const d = hyp(p.x - e.x, p.y - e.y);
    if (d > close && d < far) {
      const v = e.elite ? 35 : 95;
      e.x += (p.x - e.x) / d * v * dt;
      e.y += (p.y - e.y) / d * v * dt;
    }
  }
}

// Comets: fire along the path of a bolt, as strong as your Burning wake
export function cometTrail(s, dt) {
  s.trail += 560 * dt;
  if (s.trail < 75 || S.patch.length > 150) return;
  s.trail = 0;
  const r = S.pow.wake || 1;
  S.patch.push({ x: s.x, y: s.y, r: (24 + r) * S.m.area, t: 1.5, d: 15 + 4 * r, mine: 1, src: 'comets' });
}

// Glass winter: the pulse freezes, and anything slowed bursts into shards when it dies
export function freeze(e) {
  if (e.boss) return;
  e.stun = Math.max(e.stun || 0, e.elite ? .35 : .9);
  e.ice = S.t + e.stun;
  if (!e.elite) {
    e.act = null;
  }
}

export function shatter(e) {
  if (S.shots.length > 90) return;
  const r = S.pow.frost, a = R() * TAU;
  puff(e.x, e.y, '#c9f1ff', 5);
  for (let i = 0; i < 5; i++) {
    const b = a + i * TAU / 5;
    S.shots.push({ x: e.x, y: e.y, vx: Math.cos(b) * 460, vy: Math.sin(b) * 460, t: .38, d: 7 + 2.6 * r, pierce: 1, hit: new Set([e]), ice: true, src: 'shatter' });
  }
}
