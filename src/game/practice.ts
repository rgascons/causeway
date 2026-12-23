/** Practice: starting late in the act with a made-up build. */
import type { Build, ClassId, Items, PowerId, Powers } from '../types/index.ts';
import { keysOf, pickRandom, random, takeRandom } from '../core/utils.ts';
import { CLASSES, DEFAULT_CLASS } from '../data/classes.ts';
import { ITEM_SLOTS } from '../data/items.ts';
import { MAX_POWER_RANK, POWERS } from '../data/powers.ts';
import { CAMP_STAGE, LAST_STAGE } from '../data/routes.ts';
import { MAP_TILE_IDS } from '../data/tiles.ts';
import { camera } from '../draw/view.ts';
import { TUNING } from '../tuning.ts';
import { updateProgressBar } from '../ui/hud.ts';
import { progressAt, updatePathfinding } from '../world/paths.ts';
import { readyEvolutions } from './evolutions.ts';
import { makeItem } from './items.ts';
import { enterStage, startRun } from './run.ts';
import { state } from './state.ts';
import { recalculateTotals } from './totals.ts';

/** How far in front of the boss's gate the player starts. */
const DISTANCE_FROM_BOSS_GATE = 330;

/** Invents a middling build, as it would be at the camp or at the boss. */
export function createSampleBuild(atBoss = false, classId: ClassId = DEFAULT_CLASS): Build {
  const { startingPower } = CLASSES[classId];
  const powers: Powers = { [startingPower]: 1 };
  const availablePowers = keysOf(POWERS).filter((id) => id !== startingPower);
  const chosenPowers: PowerId[] = [startingPower];
  while (chosenPowers.length < 4) {
    chosenPowers.push(takeRandom(availablePowers));
  }
  const ranksToSpend = atBoss ? 21 : 15;
  for (let spent = 0; spent < ranksToSpend; spent++) {
    const id = pickRandom(chosenPowers);
    powers[id] = Math.min(MAX_POWER_RANK, (powers[id] ?? 0) + 1);
  }

  const items: Items = {};
  const itemCount = atBoss ? 4 : 3;
  while (keysOf(items).length < itemCount) {
    const slot = pickRandom(keysOf(ITEM_SLOTS).filter((candidate) => !items[candidate]));
    items[slot] = makeItem(random() < 0.4, slot);
  }

  if (atBoss) {
    const stats = { damage: 5, health: 4, cooldown: 4, area: 3, armor: 2, critical: 3 };
    return { classId, level: 42, gold: 0, powers, items, health: 999, stats };
  }
  const stats = { damage: 4, health: 3, cooldown: 3, area: 2, armor: 2 };
  return { classId, level: 30, gold: 2500, powers, items, health: 90, stats };
}

/** Starts a run with the given build, at the camp or just before the boss. */
export function startPractice(build: Build, atBoss = false) {
  startRun(build.classId);
  state.starterGold = build.gold;
  state.gold = build.gold;
  state.startingPicks = 0;
  state.level = build.level;
  state.xpNeeded = TUNING.xpNeeded(build.level);
  state.powers = build.powers;
  state.items = build.items;
  state.stats = build.stats;
  for (const id of readyEvolutions()) {
    state.evolutions[id] = true;
  }
  recalculateTotals();
  state.hero.health = Math.min(build.health, state.totals.maxHealth);
  state.record.startedFrom = atBoss ? 'boss' : 'practice';
  if (atBoss) {
    enterStage(LAST_STAGE, { tile: pickRandom(MAP_TILE_IDS) });
    skipToBoss();
  } else {
    enterStage(CAMP_STAGE);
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
