/** Practice: starting late in the act with a made-up build. */
import type {
  Build,
  ClassId,
  Item,
  Items,
  PowerId,
  Powers,
  SlotId,
  SpecialId,
} from '../types/index.ts';
import { keysOf, pickRandom, random, takeRandom } from '../core/utils.ts';
import { CLASSES, DEFAULT_CLASS } from '../data/classes.ts';
import { RIDE_ACT } from '../data/waves.ts';
import { ITEM_SLOTS, SPECIAL_EFFECTS } from '../data/items.ts';
import { MAX_POWER_RANK } from '../data/powers.ts';
import { campStageOf, lastStageOf } from '../data/acts.ts';
import { camera } from '../draw/view.ts';
import { TUNING } from '../tuning.ts';
import { updateProgressBar } from '../ui/hud.ts';
import { progressAt, updatePathfinding } from '../world/paths.ts';
import { readyEvolutions } from './evolutions.ts';
import { makeItem } from './items.ts';
import { evolutionsOfAct, powersOfAct } from './power-pool.ts';
import { enterStage, startRun } from './run.ts';
import { currentAct, state } from './state.ts';
import { recalculateTotals } from './totals.ts';

/** How far in front of the boss's gate the player starts. */
const DISTANCE_FROM_BOSS_GATE = 330;

/** Four powers with their ranks spread by luck, one of them the class's own. */
function pickSamplePowers(classId: ClassId, act: number, ranksToSpend: number) {
  const { startingPower } = CLASSES[classId];
  const powers: Powers = { [startingPower]: 1 };
  const availablePowers = powersOfAct(act).filter((id) => id !== startingPower);
  const chosenPowers: PowerId[] = [startingPower];
  while (chosenPowers.length < 4) {
    chosenPowers.push(takeRandom(availablePowers));
  }
  for (let spent = 0; spent < ranksToSpend; spent++) {
    const id = pickRandom(chosenPowers);
    powers[id] = Math.min(MAX_POWER_RANK, (powers[id] ?? 0) + 1);
  }
  return powers;
}

function pickSampleItems(count: number, act: number) {
  const items: Items = {};
  while (keysOf(items).length < count) {
    const slot = pickRandom(keysOf(ITEM_SLOTS).filter((candidate) => !items[candidate]));
    items[slot] = makeItem(random() < 0.4, slot, act);
  }
  return items;
}

/** What a player has at each station of the train: after 4, 8 and 11 waves. */
const STATION_BUILDS = [
  {
    level: 12,
    ranks: 13,
    items: 2,
    stats: { damage: 2, health: 1, cooldown: 1, area: 1, armor: 1 },
  },
  {
    level: 23,
    ranks: 23,
    items: 3,
    stats: { damage: 3, health: 3, cooldown: 2, area: 2, armor: 1 },
  },
  {
    level: 32,
    ranks: 31,
    items: 4,
    stats: { damage: 5, health: 4, cooldown: 3, area: 2, armor: 2 },
  },
];

/** An invented build for one of the stations, counted from 1. */
export function createStationBuild(classId: ClassId = DEFAULT_CLASS, station = 1): Build {
  const { level, ranks, items, stats } = STATION_BUILDS[station - 1];
  return {
    classId,
    level,
    gold: 0,
    powers: pickSamplePowers(classId, RIDE_ACT, ranks),
    items: pickSampleItems(items, RIDE_ACT),
    health: 999,
    stats: { ...stats },
  };
}

/** Invents a middling build, as it would be at the camp or at the boss. */
export function createSampleBuild(
  atBoss = false,
  classId: ClassId = DEFAULT_CLASS,
  act = 1,
): Build {
  const powers = pickSamplePowers(classId, act, atBoss ? 18 : 13);
  const items = pickSampleItems(atBoss ? 4 : 3, act);
  if (atBoss) {
    const stats = { damage: 4, health: 3, cooldown: 3, area: 3, armor: 2, critical: 2 };
    return { classId, level: 35, gold: 0, powers, items, health: 999, stats };
  }
  const stats = { damage: 3, health: 3, cooldown: 3, area: 2, armor: 2 };
  return { classId, level: 27, gold: 2500, powers, items, health: 90, stats };
}

/** A yellow item with the given effect at full strength. */
function makeBustedItem(slot: SlotId, effect: SpecialId, bonuses: Item['bonuses']): Item {
  const { prefix, strengths } = SPECIAL_EFFECTS[effect];
  const noun = ITEM_SLOTS[slot].nouns[0].toLowerCase();
  return { slot, effect, bonuses, name: `${prefix} ${noun}`, isRare: true, strength: strengths[1] };
}

/**
 * Everything an act has at once: every power at its highest rank, however many a player could
 * carry, every evolution, and matching items.
 */
export function createBustedBuild(classId: ClassId = DEFAULT_CLASS, act = 1): Build {
  const powers = Object.fromEntries(powersOfAct(act).map((id) => [id, MAX_POWER_RANK])) as Powers;
  return {
    classId,
    level: 60,
    gold: 0,
    powers,
    evolutions: evolutionsOfAct(act),
    items: {
      weapon: makeBustedItem('weapon', 'echo', { damage: 13, critical: 10 }),
      ring: makeBustedItem('ring', 'ignite', { damage: 13, cooldown: 10 }),
      amulet: makeBustedItem('amulet', 'brittle', { cooldown: 10, area: 18 }),
      armor: makeBustedItem('armor', 'pall', { health: 29, armor: 3 }),
    },
    health: Infinity,
    stats: { damage: 8, cooldown: 6, health: 6, area: 4, armor: 3, critical: 4, dodge: 1 },
    isBusted: true,
  };
}

/** Gives a fresh run everything that is part of a build. */
export function useBuild(build: Build) {
  state.gold = build.gold;
  state.startingPicks = 0;
  state.level = build.level;
  state.xpNeeded = TUNING.xpNeeded(build.level);
  state.powers = build.powers;
  state.items = build.items;
  state.stats = build.stats;
  for (const id of build.evolutions ?? readyEvolutions()) {
    state.evolutions[id] = true;
  }
  recalculateTotals();
  state.hero.health = Math.min(build.health, state.totals.maxHealth);
}

/** Starts a run with the given build, at the camp of an act or just before its boss. */
export function startPractice(build: Build, atBoss = false, actNumber = 1) {
  startRun(build.classId, actNumber);
  useBuild(build);
  const startingPoint = atBoss ? 'boss' : 'practice';
  state.record.startedFrom = build.isBusted ? 'busted' : startingPoint;
  const act = currentAct();
  if (atBoss) {
    enterStage(lastStageOf(act), { tile: pickRandom(act.tiles) });
    skipToBoss();
  } else {
    enterStage(campStageOf(act));
  }
}

/** Empties the last map and puts the player right outside the arena. */
function skipToBoss() {
  const { map, hero } = state;
  for (const gate of map.gates) {
    gate.isOpen = true;
    gate.raisedAmount = 0;
  }
  state.enemies = [];
  state.reserves = 0;
  state.roamingPacksLeft = 0;
  state.zone = map.gates.length - 1;

  const bossGate = map.gates.at(-1)!;
  hero.x = bossGate.x - bossGate.directionX * DISTANCE_FROM_BOSS_GATE;
  hero.y = bossGate.y - bossGate.directionY * DISTANCE_FROM_BOSS_GATE;
  hero.health = state.totals.maxHealth;
  camera.x = hero.x;
  camera.y = hero.y;

  state.progress = progressAt();
  state.bestProgress = state.progress;
  state.lingerMark = state.progress;
  updateProgressBar();
  updatePathfinding();
}
