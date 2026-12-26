/**
 * The last train: a ride through waves of monsters. It is a run like any other, but on a single
 * map, and `state.stage` counts its waves. For now it is only for practice.
 */
import type {
  ClassId,
  HordeKind,
  PackOptions,
  Point,
  Ride,
  Wave,
  WavePack,
} from '../types/index.ts';
import { sounds } from '../core/sound.ts';
import { hypot, random, randomBetween } from '../core/utils.ts';
import { RIDE_ACT, WAVES } from '../data/waves.ts';
import { HORDE_MIXES } from '../enemies/horde-mixes.ts';
import { describePack, spawnNear, spawnPack } from '../enemies/spawn.ts';
import { recordMap } from '../save/log.ts';
import { showMessage, updateProgressBar } from '../ui/hud.ts';
import { updatePathfinding } from '../world/paths.ts';
import {
  createTrainMap,
  moveScenery,
  TRAIN_HALF_LENGTH,
  TRAIN_HALF_WIDTH,
} from '../world/train.ts';
import { cancelTwists, hangBeam, startBend, updateTwists } from '../world/twists.ts';
import { emitParticles, emitRing } from './effects.ts';
import { healWithText } from './healing.ts';
import { startMagnet, updateMagnet } from './magnet.ts';
import { createStageCounters, finishRun, startRun, summarizeStage } from './run.ts';
import { currentMonsters, state } from './state.ts';

const SECONDS_BEFORE_FIRST_WAVE = 2.5;
const SECONDS_BETWEEN_WAVES = 3.5;
const BOARDING_INTERVAL = 0.8;
const GROUP_SIZE: [min: number, max: number] = [3, 7];
/** Monsters are announced by dust at the edge for this long. */
const CLIMB_SECONDS = 0.6;
/** Nobody climbs up closer to the player than this. */
const MIN_CLIMB_DISTANCE = 190;
const DUST_COLOR = '#b9a184';
/** The most of these in one group, because they are the hardest to deal with. */
const MAX_IN_GROUP: Partial<Record<HordeKind, number>> = {
  brute: 1,
  acolyte: 1,
  shieldbearer: 2,
  lampkeeper: 1,
  powderCarrier: 2,
};

const SECONDS_BEFORE_FIRST_TWIST = 4;
const SECONDS_BETWEEN_TWISTS: [min: number, max: number] = [6.5, 8.5];
/** The share of their health the player gets back after every wave. */
const HEAL_SHARE = 0.15;

function createRide(): Ride {
  return {
    breakSeconds: SECONDS_BEFORE_FIRST_WAVE,
    isWaveRunning: false,
    magnet: null,
    monstersLeft: 0,
    packsLeft: [],
    climbingCount: 0,
    boardingCooldown: 0,
    twistCooldown: 0,
    twistCount: 0,
    bend: null,
    beams: [],
    duckSeconds: 0,
    shoutCooldown: 0,
    distance: 0,
  };
}

/** Starts a ride with a new character at level 1, as an ordinary run does. */
export function startRide(classId?: ClassId) {
  startRun(classId, RIDE_ACT);
  state.record.startedFrom = 'train';
  state.ride = createRide();
  state.route = { tile: 'train' };
  state.map = createTrainMap();
  state.enemies = [];
  state.reserves = 0;
  updatePathfinding();
  updateProgressBar();
  showMessage('The last train', 'Do not miss it');
}

function currentWave(): Wave {
  return WAVES[state.stage];
}

/** How much of the ride is behind the player, from 0 to 1. */
export function rideProgress() {
  const { ride, stage } = state;
  if (!ride) {
    return 0;
  }
  let share = 0;
  if (ride.magnet) {
    share = 1;
  } else if (ride.isWaveRunning) {
    share = 1 - ride.monstersLeft / currentWave().monsterCount;
  }
  return (stage + share) / WAVES.length;
}

/** How many monsters of the current wave are left. Elites count too. */
export function countWaveEnemies() {
  const { ride, enemies } = state;
  if (!ride?.isWaveRunning) {
    return 0;
  }
  return enemies.length + ride.climbingCount + ride.monstersLeft;
}

/** Everything that only happens on the train. Replaces zones, gates and the exit of a map. */
export function updateRide(deltaSeconds: number) {
  const { ride } = state;
  if (!ride) {
    return;
  }
  moveScenery(deltaSeconds);
  updateTwists(deltaSeconds);
  if (state.isOver) {
    return;
  }
  if (ride.magnet) {
    if (updateMagnet(ride.magnet, deltaSeconds)) {
      ride.magnet = null;
      finishWave(ride);
    }
    return;
  }
  if (!ride.isWaveRunning) {
    ride.breakSeconds -= deltaSeconds;
    if (ride.breakSeconds <= 0) {
      startWave(ride);
    }
    return;
  }
  sendMonsters(ride, deltaSeconds);
  sendTwists(ride, deltaSeconds);
  if (countWaveEnemies() === 0 && ride.packsLeft.length === 0) {
    ride.isWaveRunning = false;
    showMessage('Wave cleared');
    cancelTwists(ride);
    startMagnet(ride);
  }
}

function startWave(ride: Ride) {
  const { name, hint, monsterCount, packs } = currentWave();
  ride.isWaveRunning = true;
  ride.monstersLeft = monsterCount;
  ride.packsLeft = [...packs];
  ride.boardingCooldown = 0;
  ride.twistCooldown = SECONDS_BEFORE_FIRST_TWIST;
  ride.twistCount = 0;
  sounds.whistle();
  showMessage(name, hint);
}

/** Ends the wave for good, once the player has collected everything. */
function finishWave(ride: Ride) {
  recordMap();
  summarizeStage();
  if (state.stage === WAVES.length - 1) {
    finishRun('won');
    return;
  }
  Object.assign(state, createStageCounters(state.time, state.level, state.kills));
  state.stage++;
  state.bonusPicks++;
  ride.breakSeconds = SECONDS_BETWEEN_WAVES;
  healWithText(state.totals.maxHealth * HEAL_SHARE, 'wave');
}

// ---------- monsters ----------

function sendMonsters(ride: Ride, deltaSeconds: number) {
  ride.boardingCooldown -= deltaSeconds;
  if (ride.boardingCooldown > 0) {
    return;
  }
  ride.boardingCooldown = BOARDING_INTERVAL;
  sendDuePack(ride);
  const present = state.enemies.filter((enemy) => !enemy.elite).length + ride.climbingCount;
  const wantedCount = Math.min(ride.monstersLeft, currentWave().crowdSize - present);
  if (wantedCount > 0) {
    boardGroup(ride, wantedCount);
  }
}

/** Packs come evenly spread over the wave, and the first never right at its start. */
function sendDuePack(ride: Ride) {
  const { packs, monsterCount } = currentWave();
  const sentCount = packs.length - ride.packsLeft.length;
  const isDue = 1 - ride.monstersLeft / monsterCount >= (sentCount + 1) / (packs.length + 1);
  if (isDue && ride.packsLeft.length > 0) {
    boardPack(ride, ride.packsLeft.shift()!);
  }
}

/** A place at one of the long edges, and not right beside the player. */
function pickBoardingPlace(): Point {
  const { hero } = state;
  let place: Point = [0, 0];
  for (let attempt = 0; attempt < 20; attempt++) {
    const side = random() < 0.5 ? 1 : -1;
    const reach = TRAIN_HALF_LENGTH - 80;
    // near enough to the player to be seen, however long the train is
    const y = Math.max(-reach, Math.min(reach, hero.y + randomBetween(-520, 520)));
    place = [side * (TRAIN_HALF_WIDTH - 30), y];
    if (hypot(place[0] - hero.x, place[1] - hero.y) > MIN_CLIMB_DISTANCE) {
      break;
    }
  }
  return place;
}

/** Shows where someone climbs up, and lets them appear there a moment later. */
function climbAboard(ride: Ride, count: number, appear: (x: number, y: number) => void) {
  const [x, y] = pickBoardingPlace();
  ride.climbingCount += count;
  emitRing(x, y, 70, CLIMB_SECONDS, DUST_COLOR);
  emitParticles(x, y, DUST_COLOR, 5);
  state.delayedActions.push({
    secondsLeft: CLIMB_SECONDS,
    run: () => {
      ride.climbingCount -= count;
      emitParticles(x, y, DUST_COLOR, 6);
      appear(x, y);
    },
  });
}

function boardGroup(ride: Ride, maxCount: number) {
  const { pickAmbush } = HORDE_MIXES[currentMonsters()];
  const kind = pickAmbush(random(), state.stage > 0);
  const size = Math.min(maxCount, Math.floor(randomBetween(...GROUP_SIZE)));
  const specialCount = Math.min(size, MAX_IN_GROUP[kind] ?? size);
  ride.monstersLeft -= size;
  climbAboard(ride, size, (x, y) => {
    for (let index = 0; index < size; index++) {
      spawnNear(index < specialCount ? kind : 'grunt', x, y, 45);
    }
  });
}

function boardPack(ride: Ride, wavePack: WavePack) {
  const isBlue = wavePack === 'blue';
  const kind = isBlue ? 'blue' : 'yellow';
  const options: PackOptions = isBlue
    ? { modifierCount: 1 }
    : { modifierCount: 2, yellowKind: wavePack };
  climbAboard(ride, 1, (x, y) => {
    const pack = spawnPack(kind, x * 0.6, y, options);
    sounds[kind]();
    showMessage(describePack(pack, 'jump', 'aboard'));
  });
}

// ---------- twists ----------

function sendTwists(ride: Ride, deltaSeconds: number) {
  const { twists } = currentWave();
  ride.twistCooldown -= deltaSeconds;
  if (twists.length === 0 || ride.twistCooldown > 0 || ride.bend) {
    return;
  }
  const twist = twists[ride.twistCount % twists.length];
  ride.twistCount++;
  ride.twistCooldown = randomBetween(...SECONDS_BETWEEN_TWISTS);
  if (twist === 'bend') {
    startBend(ride);
  } else {
    hangBeam(ride);
  }
}
