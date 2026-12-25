/** A run from start to finish: creating it, moving between stages, and ending it. */
import type { ClassId, Hero, PaceCounters, Route, RunState } from '../types/index.ts';
import { pickRandom } from '../core/utils.ts';
import { sounds } from '../core/sound.ts';
import { CLASSES, DEFAULT_CLASS } from '../data/classes.ts';
import { GATE_GUARDS } from '../data/monsters.ts';
import { ACTS, campStageOf, lastStageOf } from '../data/acts.ts';
import { BOONS, CURSES } from '../data/routes.ts';
import { TILESETS } from '../data/tiles.ts';
import { camera } from '../draw/view.ts';
import { guardHealthLevel, populateZone } from '../enemies/horde.ts';
import { spawnPack } from '../enemies/spawn.ts';
import { bank, forfeitGold, saveBank } from '../save/bank.ts';
import { createRunRecord, logEvent, measurePace, recordMap, saveRun } from '../save/log.ts';
import { TUNING } from '../tuning.ts';
import { showMessage, updateHud, updateLoadoutBar, updateProgressBar } from '../ui/hud.ts';
import { openRouteChoice } from '../ui/routes.ts';
import { openResultScreen } from '../ui/result.ts';
import { generateMap } from '../world/map.ts';
import { updatePathfinding } from '../world/paths.ts';
import { wearKeptItem } from './keeping.ts';
import { collectDrop } from './loot.ts';
import {
  currentAct,
  currentBoss,
  currentMapIndex,
  currentStageName,
  setState,
  state,
  isPracticeRun,
} from './state.ts';
import { recalculateTotals } from './totals.ts';

function createHero(): Hero {
  return {
    x: 0,
    y: 0,
    health: TUNING.playerHealth,
    invulnerableSeconds: 0,
    slowSeconds: 0,
    dashSeconds: 0,
    facing: 1,
    walkCycle: 0,
    dashX: 0,
    dashY: 0,
    dodgesReady: 0,
    dodgeCooldown: 0,
    dodgeCooldownTotal: 0,
    hasDodgedHit: false,
    velocityX: 0,
    velocityY: 0,
    nextFireHitAt: 0,
  };
}

function createPaceCounters(startKills: number, startTime: number): PaceCounters {
  return {
    samples: 0,
    quietSamples: 0,
    yellowSeconds: 0,
    startKills,
    lastRewardAt: startTime,
    longestRewardGap: 0,
    killHistory: [],
  };
}

/** What is counted during a stage, for the log and the result screen. */
export function createStageCounters(time: number, level: number, kills: number) {
  return {
    stageStartedAt: time,
    stageStartLevel: level,
    gateFightSeconds: [],
    damageDealt: {},
    damageTaken: {},
    hitsTaken: {},
    healingDone: {},
    attacksDodged: {},
    enemyAttacks: {},
    dodgeCount: 0,
    damageSinceSample: 0,
    killsAtLastSample: kills,
    paceCounters: createPaceCounters(kills, time),
  } satisfies Partial<RunState>;
}

/** The part of the run that starts afresh on every stage. */
function createStageState(stage: number, time: number, level: number, kills: number) {
  return {
    ...createStageCounters(time, level, kills),
    stage,

    enemies: [],
    shots: [],
    orbs: [],
    firePatches: [],
    telegraphs: [],
    delayedActions: [],
    drops: [],
    effects: [],
    floatingTexts: [],
    scythes: [],
    kegs: [],
    pickaxes: [],
    wisps: [],
    bossFight: null,

    progress: 0,
    bestProgress: 0,
    lingerMark: 0,
    zone: 0,
    reserves: 0,
    roamingPacksLeft: 0,
    lingerSeconds: 0,
    lingerWarnedAt: 0,
    directorCredits: 0,
    secondsSincePack: 0,
    spawnCooldown: 0,
    pathfindingCooldown: 0,
    leapCooldown: 0,
  } satisfies Partial<RunState>;
}

/** Everything a run starts with. The map and the totals are filled in by `startRun`. */
function createRunState(classId: ClassId, act: number): RunState {
  const upgrades = { ...bank.upgrades };
  const route: Route = { tile: pickRandom(ACTS[act - 1].tiles) };
  const record = createRunRecord(classId, act);
  record.upgrades = upgrades;
  return {
    ...createStageState(0, 0, 1, 0),
    map: null!,
    ride: null,
    totals: null!,
    time: 0,
    hero: createHero(),
    isOver: false,

    dialogActions: null,
    openScreen: '',
    isShopOpen: false,
    choices: null,
    pendingLevelUps: 0,
    pendingItems: [],
    startingPicks: 0,
    bonusPicks: 0,

    level: 1,
    xp: 0,
    xpNeeded: TUNING.xpNeeded(1),
    gold: 0,
    goldSpent: 0,
    kills: 0,
    eliteKills: 0,
    act,
    classId,
    powers: { [CLASSES[classId].startingPower]: 1 },
    evolutions: {},
    items: {},
    stats: {},
    upgrades,
    powerCooldowns: {},
    secondWinds: upgrades.secondWind ?? 0,

    route,
    routeOffers: null,
    visitedTiles: [],
    shopOffers: null,
    hasBoughtPower: false,
    gambleCount: 0,
    bossCrashes: 0,
    isFirstActWin: false,

    nextPackKind: 'blue',
    directorCooldown: 0,

    scytheAngle: 0,
    orbsCut: 0,
    smokeCooldown: 0,
    enemiesInSmoke: 0,
    rodCooldown: 0,
    lanternCooldown: 0,
    distanceSinceFire: 0,
    distanceSinceStride: 0,
    plateReadyAt: 0,
    nextSpiteAt: 0,

    screenShake: 0,
    slowMotionSeconds: 0,
    messageSeconds: 0,

    record,
    mapSummaries: [],
    sampleCooldown: 0,
  };
}

/** How many powers the player may choose before the first map. */
export function startingPickCount() {
  return 1 + (state.upgrades.headStart ?? 0);
}

/** Starts a new run on the first map. */
export function startRun(classId: ClassId = DEFAULT_CLASS, act = 1) {
  setState(createRunState(classId, act));
  recalculateTotals();
  state.hero.health = state.totals.maxHealth;
  enterStage(0);
}

/**
 * Starts a run that counts. It begins with the item kept from the one before, but gold that was
 * not spent is lost.
 */
export function startFullRun(classId: ClassId, act: number) {
  startRun(classId, act);
  if (bank.gold > 0) {
    logEvent('forfeit', { gold: bank.gold });
    forfeitGold();
  }
  wearKeptItem();
}

/** Builds a stage and puts the player at its start. Without a route, the current one is kept. */
export function enterStage(stage: number, route: Route = state.route) {
  const act = currentAct();
  const isCamp = stage === campStageOf(act);
  const boss = stage === lastStageOf(act) ? currentBoss() : undefined;
  state.route = isCamp ? { tile: 'camp' } : route;
  Object.assign(state, createStageState(stage, state.time, state.level, state.kills));
  recalculateTotals();

  state.map = generateMap(isCamp, TILESETS[state.route.tile], boss);
  placeHeroAtStart(state.hero);
  if (isCamp) {
    state.shopOffers = null;
    state.hasBoughtPower = false;
  } else {
    state.visitedTiles.push(state.route.tile);
    postGateGuards();
    populateZone(0);
  }
  if (stage === 0) {
    state.startingPicks = startingPickCount();
  }

  updatePathfinding();
  announceStage();
  updateLoadoutBar();
  updateProgressBar();
}

function placeHeroAtStart(hero: Hero) {
  hero.x = 0;
  hero.y = 0;
  hero.previousX = 0;
  hero.previousY = 0;
  hero.slowSeconds = 0;
  hero.dashSeconds = 0;
  hero.nextFireHitAt = 0;
  hero.dodgeCooldown = 0;
  // more than anyone can hold: the first tick lowers it to the player's maximum
  hero.dodgesReady = Infinity;
  camera.x = 0;
  camera.y = 0;
}

function postGateGuards() {
  const mapIndex = currentMapIndex();
  const guardPlan = GATE_GUARDS[mapIndex];
  state.map.gates.forEach((gate, gateIndex) => {
    if (gate.isBossGate) {
      return;
    }
    const [kind, modifierCount] = guardPlan[gateIndex];
    gate.guards = spawnPack(kind, gate.guardX, gate.guardY, {
      modifierCount,
      isAsleep: true,
      gate,
      healthLevel: guardHealthLevel(mapIndex, gateIndex, kind),
    });
  });
}

function announceStage() {
  const { tile, curse, boon } = state.route;
  const effects = curse && boon ? `${CURSES[curse].name}, ${BOONS[boon].name.toLowerCase()}` : '';
  showMessage(TILESETS[tile].name, effects);
}

function average(values: number[]) {
  return values.length ? values.reduce((total, value) => total + value, 0) / values.length : 0;
}

/** Notes how the current map or wave went, for the result screen. */
export function summarizeStage() {
  state.mapSummaries.push({
    pace: measurePace(),
    name: currentStageName(),
    seconds: state.time - state.stageStartedAt,
    levelsGained: state.level - state.stageStartLevel,
    averageGateFight: average(state.gateFightSeconds),
  });
}

/** Called when the player reaches the exit of a stage. */
export function completeStage() {
  const campStage = campStageOf(currentAct());
  for (const drop of state.drops) {
    collectDrop(drop);
  }
  recordMap();
  // a drop can hurt nobody, but a map must never be left without health
  state.hero.health = Math.max(1, state.hero.health);
  if (state.stage !== campStage) {
    summarizeStage();
  }
  if (state.stage === lastStageOf(currentAct())) {
    finishRun('won');
    return;
  }
  setTimeout(saveRun, 0);
  const nextStage = state.stage + 1;
  if (nextStage === campStage) {
    enterStage(campStage);
  } else {
    openRouteChoice(nextStage);
  }
}

/** Ends the run, banks its gold and shows the result. Only a win keeps all of the gold. */
export function finishRun(result: 'won' | 'died' | 'quit') {
  state.isOver = true;
  const hasWon = result === 'won';
  const goldEarned = isPracticeRun() ? 0 : state.gold;
  const goldLost = hasWon ? 0 : Math.ceil(goldEarned / 2);
  const goldKept = goldEarned - goldLost;

  if (!hasWon) {
    recordMap();
  }
  bank.gold += goldKept;
  void saveBank();
  state.record.goldKept = goldKept;
  state.record.result = result;
  if (result === 'died') {
    state.record.killedBy = state.lastHitBy;
  }
  const saving = saveRun();

  if (hasWon) {
    sounds.level();
  } else {
    summarizeStage();
  }
  updateHud();
  openResultScreen(result, goldKept, goldLost, saving);
}
