// A run: starting it, entering and leaving maps, and totalling the player's stats.
import { pick, R } from './core.js';
import { TUNE } from './tuning.js';
import { makeItem, SLOTS } from './data/items.js';
import { MAXR, POW } from './data/powers.js';
import { BOON, CAMP, CURSE, LAST, nameOf } from './data/routes.js';
import { STAT } from './data/stats.js';
import { MAPTILES, TILES } from './data/tiles.js';
import { bank, UPS } from './bank.js';
import { cam } from './draw/view.js';
import { guardLvl, GUARDS, mkPack, populate } from './enemies/spawn.js';
import { evoReady } from './evolutions.js';
import { mapLog, newRec, pace, save } from './log.js';
import { take } from './loot.js';
import { off, S, setState } from './state.js';
import { drawBar, drawRoad, say } from './ui/hud.js';
import { openRoute } from './ui/routes.js';
import { finish } from './ui/screens.js';
import { makeMap } from './world/map.js';
import { flow, progress } from './world/paths.js';

export function newRun() {
  setState({ map: null, t: 0, p: { x: 0, y: 0, hp: TUNE.playerHp, inv: 0, slow: 0, face: 1, walk: 0 }, lvl: 1, xp: 0, need: TUNE.xpNeed(1), gold: 0, kills: 0, elites: 0,
    pow: { bolt: 1 }, cd: {}, items: {}, E: [], shots: [], patch: [], fx: [], num: [], drops: [], tele: [], later: [],
    credits: 0, want: 'blue', dry: 0, prog: 0, best: 0, spawnT: 0, flowT: 0, lvlq: 0, itemq: [], modal: null, over: false, ang: 0, wakeD: 0, shake: 0, msgT: 0, zone: 0, pool: 0, roam: 0, linger: 0, mark: 0 });
  S.evo = {};
  S.up = { ...bank.up };
  S.rt = { tile: pick(MAPTILES) };
  S.seen = [];
  S.wind = S.up.wind || 0;
  S.rec = newRec();
  S.rec.up = S.up;
  S.dealt = {};
  S.taken = {};
  S.hits = {};
  S.healed = {};
  S.dodged = {};
  S.dashes = 0;
  S.acts = {};
  S.win = 0;
  S.stats = {};
  S.stage = 0;
  S.log = [];
  S.gambles = 0;
  S.spent = 0;
  recalc();
  S.p.hp = S.m.maxhp;
  enter(0);
}

export function enter(st, rt) {
  const p = S.p;
  S.rt = st == CAMP ? { tile: 'camp' } : rt || S.rt;
  if (st != CAMP) {
    S.seen.push(S.rt.tile);
  }
  Object.assign(S, { stage: st, E: [], shots: [], patch: [], fx: [], num: [], drops: [], tele: [], later: [], bl: [], orbs: [], credits: 0, dry: 0, prog: 0, best: 0, mark: 0, linger: 0, pool: 0, roam: 0, zone: 0, flowT: 0, spawnT: 0, warned: 0, t0: S.t, l0: S.lvl, fights: [], dealt: {}, taken: {}, hits: {}, healed: {}, dodged: {}, dashes: 0, acts: {}, leapT: 0, win: 0, pc: { n: 0, quiet: 0, yellow: 0, k0: S.kills, rew: S.t, gap: 0, q: [] } });
  S.lastK = S.kills;
  p.dash = p.dcd = p.fireT = 0;
  p.dn = 9;
  p.ox = p.oy = 0;
  recalc();
  S.boss = null;
  S.map = makeMap(st == CAMP, TILES[S.rt.tile], st == LAST);
  p.x = p.y = 0;
  p.slow = 0;
  if (st != CAMP) {
    const m = off(), g2 = GUARDS[m];
    S.map.gates.forEach((g, i) => {
      if (g.boss) return;
      const [k, n] = g2[Math.min(i, 3)];
      g.pack = mkPack(k, g.gx, g.gy, { mods: n, sleep: true, gate: g, lvl: guardLvl(m, i, k) });
    });
    populate(0);
  }
  if (st == 0) {
    S.first = 1 + (S.up.head || 0);
  }
  flow();
  cam.x = cam.y = 0;
  say(TILES[S.rt.tile].n, S.rt.curse ? `${CURSE[S.rt.curse].n}, ${BOON[S.rt.boon].n.toLowerCase()}` : '');
  drawBar();
  drawRoad();
}

// reached the exit of the current stage
export function leave() {
  for (const d of S.drops) {
    take(d);
  }
  mapLog();
  S.p.hp = Math.max(1, S.p.hp);
  if (S.stage != CAMP) {
    S.log.push({ p: pace(), n: nameOf(S.stage), t: S.t - S.t0, l: S.lvl - S.l0, f: S.fights.reduce((a, b) => a + b, 0) / (S.fights.length || 1) });
  }
  if (S.stage == LAST) return finish(true);
  setTimeout(save, 0);
  if (S.stage + 1 == CAMP) {
    enter(CAMP);
    S.offers = null;
    S.bought = false;
  } else {
    openRoute(S.stage + 1);
  }
}

export function practice(q, boss) {
  newRun();
  Object.assign(S, { gift: q.gold, first: 0, lvl: q.lvl, need: TUNE.xpNeed(q.lvl), gold: q.gold, pow: q.pow, items: q.items, stats: q.stats });
  for (const k of evoReady()) {
    S.evo[k] = true;
  }
  recalc();
  S.p.hp = Math.min(q.hp, S.m.maxhp);
  S.rec.from = boss ? 'boss' : 'practice';
  if (!boss) {
    enter(CAMP);
    S.offers = null;
    S.bought = false;
    return;
  }
  enter(LAST, { tile: pick(MAPTILES) });
  const M = S.map, g = M.gates.at(-1);
  for (const o of M.gates) {
    o.open = true;
    o.rise = 0;
  }
  S.E = [];
  S.pool = S.roam = 0;
  S.zone = 3;
  S.p.x = g.x - g.dx * 330;
  S.p.y = g.y - g.dy * 330;
  S.best = S.mark = S.prog = progress();
  S.p.hp = S.m.maxhp;
  cam.x = S.p.x;
  cam.y = S.p.y;
  drawRoad();
  flow();
}

// a middling build as it would be at the camp, or at the boss
export function sampleBuild(boss) {
  const pow = { bolt: 1 }, ks = Object.keys(POW), mine = [];
  while (mine.length < 4) {
    mine.push(ks.splice(R() * ks.length | 0, 1)[0]);
  }
  for (let i = 0; i < (boss ? 21 : 15); i++) {
    const k = pick(mine);
    pow[k] = Math.min(MAXR, (pow[k] || 0) + 1);
  }
  const items = {};
  while (Object.keys(items).length < (boss ? 4 : 3)) {
    const k = pick(Object.keys(SLOTS).filter(k => !items[k]));
    items[k] = makeItem(R() < .4, k);
  }
  return boss ? { lvl: 42, gold: 0, pow, items, hp: 999, stats: { dmg: 5, hp: 4, cd: 4, area: 3, arm: 2, crit: 3 } } : { lvl: 30, gold: 2500, pow, items, hp: 90, stats: { dmg: 4, hp: 3, cd: 3, area: 2, arm: 2 } };
}

export function recalc() {
  const m = { dmg: 0, cd: 0, area: 0, spd: 0, hp: 0, crit: 4, arm: 0, gold: 0, regen: 0, xp: 0, dash: 0 };
  const B = BOON[S.rt.boon]?.m || {};
  for (const k in S.stats) {
    m[k] += S.stats[k] * STAT[k].v;
  }
  for (const k in S.up) {
    if (k in m) {
      m[k] += S.up[k] * UPS[k].v;
    }
  }
  for (const k in B) {
    m[k] += B[k];
  }
  const s = {};
  for (const it of Object.values(S.items)) {
    for (const k in it.a) {
      m[k] += it.a[k];
    }
    s[it.s] = it.v;
  }
  S.m = {
    dmg: 1 + m.dmg / 100, cd: 1 / (1 + m.cd / 100), area: 1 + m.area / 100, spd: 1 + m.spd / 100, maxhp: TUNE.playerHp + m.hp, crit: m.crit / 100, arm: m.arm, gold: 1 + m.gold / 100, regen: TUNE.regen + m.regen, xp: 1 + m.xp / 100, ...s
  };
  S.m.dashes = Math.min(TUNE.dashMax, 1 + m.dash + (s.fleet || 0));
  S.p.hp = Math.min(S.p.hp, S.m.maxhp);
}
