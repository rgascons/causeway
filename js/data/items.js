// Items: small stat bonuses plus one effect that changes how you play.
import { pick, R, rr } from '../core.js';
import { svg } from './powers.js';
import { S } from '../state.js';

const AFF = {
  dmg: { r: [6, 10], t: v => `+${v}% damage` }, cd: { r: [5, 8], t: v => `Powers recharge ${v}% faster` },
  area: { r: [8, 14], t: v => `+${v}% power size` }, spd: { r: [4, 7], t: v => `+${v}% move speed` },
  hp: { r: [12, 22], t: v => `+${v} max health` }, crit: { r: [4, 8], t: v => `+${v}% chance of double damage` },
  arm: { r: [1, 2], t: v => `Take ${v} less damage per hit` }, gold: { r: [15, 25], t: v => `+${v}% gold` }
};

// every item has one effect that changes how you play; v = [blue, yellow] strength; need = only offered with that power
const pc = v => Math.round(v * 100) + '%';

const SPEC = {
  fork: { p: 'Forking', need: 'bolt', v: [.45, .8], t: v => `Ember bolts split in two on hit, each half dealing ${pc(v)} damage` },
  ignite: { p: 'Smouldering', v: [.1, .2], t: v => `Hits burn enemies for another ${pc(v * 5)} of the damage` },
  volatile: { p: 'Volatile', v: [14, 26], t: v => `Slain enemies explode for ${v} damage` },
  echo: { p: 'Echoing', v: [.15, .3], t: v => `Powers have a ${pc(v)} chance to fire twice` },
  brittle: { p: 'Brittle', need: 'frost', v: [.25, .5], t: v => `Slowed enemies take ${pc(v)} more damage` },
  stride: { p: 'Thundering', v: [30, 55], t: v => `Every few seconds of running releases a shockwave for ${v} damage` },
  spite: { p: 'Spiteful', v: [40, 75], t: v => `When you are hurt, everything near you takes ${v} damage and is thrown back` },
  grit: { p: 'Desperate', v: [.3, .55], t: v => `Below 40% health, powers recharge ${pc(v)} faster` },
  toll: { p: 'Tolling', need: 'stars', v: [.8, 1.5], t: v => `Falling bells stun enemies for ${v} seconds` },
  reap: { p: 'Reaping', need: 'blades', v: [.3, .6], t: v => `Enemies close to you take ${pc(v)} more damage` },
  pall: { p: 'Shrouded', need: 'smoke', v: [.4, .8], t: v => `Each enemy in your smoke blocks ${v} damage from every hit, up to 8` },
  fleet: { p: 'Fleet', v: [1, 1], t: () => 'Dodge twice before it needs to recharge' },
  harvest: { p: 'Grim', v: [6, 12], t: v => `Each elite you kill heals you for ${v}` }
};

export const SLOTS = {
  weapon: { n: ['Censer', 'Billhook', 'Rod'], i: svg('<path d="M4 20 17 7l-2-2 4-3 3 3-3 4-2-2L7 23z" fill="#cfe0da"/>') },
  armor: { n: ['Coat', 'Mail', 'Habit'], i: svg('<path d="M7 3h10l5 5-4 3v11H6V11L2 8z" fill="#cfe0da"/>') },
  ring: {
    n: ['Ring', 'Band', 'Seal'], i: svg('<circle cx="12" cy="15" r="6.5" fill="none" stroke="#cfe0da" stroke-width="3"/><path d="m12 1 4 4-4 4-4-4z" fill="#cfe0da"/>')
  },
  amulet: {
    n: ['Charm', 'Rosary', 'Locket'], i: svg('<path d="M4 2c0 8 4 11 8 11s8-3 8-11" fill="none" stroke="#cfe0da" stroke-width="2.4"/><circle cx="12" cy="17" r="5" fill="#cfe0da"/>')
  }
};

export function makeItem(rare, slot = pick(Object.keys(SLOTS))) {
  const it = { slot, rare, a: {} };
  const ks = Object.keys(AFF);
  const worn = Object.values(S.items).map(i => i.s);
  for (let i = 0; i < (rare ? 2 : 1); i++) {
    const k = ks.splice(R() * ks.length | 0, 1)[0], d = AFF[k];
    it.a[k] = Math.round(rr(...d.r) * (rare ? 1.3 : 1));
  }
  it.s = pick(Object.keys(SPEC).filter(k => (!SPEC[k].need || S.pow[SPEC[k].need]) && !worn.includes(k) && !(k == 'fleet' && S.stats.dash)));
  it.v = SPEC[it.s].v[rare ? 1 : 0];
  it.n = SPEC[it.s].p + ' ' + pick(SLOTS[slot].n).toLowerCase();
  return it;
}
export const effect = it => SPEC[it.s].t(it.v), itemLines = it => [`<b>${effect(it)}</b>`, ...Object.entries(it.a).map(([k, v]) => AFF[k].t(v))];
