/**
 * The last train: a ride through waves of monsters. It is a run like any other, but on a single
 * map, and `state.stage` counts its waves. For now it is only for practice.
 */
import type { ClassId, Ride, TwistId, Wave } from '../types/index.ts';
import { sounds } from '../core/sound.ts';
import { average, randomBetween } from '../core/utils.ts';
import { bossHealthShare } from '../enemies/boss.ts';
import { RIDE_ACT, STATION_NAMES, STRETCHES, WAVES } from '../data/waves.ts';
import { recordMap } from '../save/log.ts';
import { showMessage, updateLoadoutBar, updateProgressBar } from '../ui/hud.ts';
import { updatePathfinding } from '../world/paths.ts';
import { dismissRival, updateRival } from '../world/rival-train.ts';
import { startWagonFire, updateWagonFire } from '../world/burning-wagon.ts';
import { createTrainMap, moveScenery, WAGON_COUNT } from '../world/train.ts';
import { shortenTunnel, startTunnel } from '../world/tunnel.ts';
import { cancelTwists, hangBeam, startBend, updateTwists } from '../world/twists.ts';
import { sendMonsters, sendRival } from './boarding.ts';
import { isFinaleWon } from './finale.ts';
import { healWithText } from './healing.ts';
import { startMagnet, updateMagnet } from './magnet.ts';
import { createStationBuild, useBuild } from './practice.ts';
import { createStageCounters, finishRun, startRun, summarizeStage } from './run.ts';
import { bossFights, rideOnTrain, state } from './state.ts';
import { approachStation, isStopping, updateStation } from './station.ts';

const SECONDS_BEFORE_FIRST_WAVE = 2.5;
const SECONDS_BETWEEN_WAVES = 3.5;
const SECONDS_BEFORE_FIRST_TWIST = 4;
/** The share of a wave that has to be aboard before its big event. */
const EVENT_SHARE = 0.3;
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
    tunnel: null,
    rival: null,
    hasRivalCome: false,
    hasBurned: false,
    jumpers: [],
    station: null,
    wagonFire: null,
    wagonCount: WAGON_COUNT,
    looseWagon: null,
    stretch: null,
    speedShare: 1,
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

/** Starts a ride at one of its stations, counted from 1, with a build as it would be there. */
export function startRideAtStation(classId?: ClassId, station = 1) {
  startRide(classId);
  useBuild(createStationBuild(classId, station));
  const stops = WAVES.flatMap(({ endsAtStation }, index) => (endsAtStation ? [index + 1] : []));
  state.stage = stops[station - 1];
  state.ride!.station = { phase: 'waiting', name: STATION_NAMES[station - 1], y: 0 };
  updateLoadoutBar();
}

/** The wave as the player meets it, which depends on the way they chose at the last station. */
export function currentWave(): Wave {
  const wave = WAVES[state.stage];
  const stretch = state.ride?.stretch;
  if (!stretch) {
    return wave;
  }
  const { monsterShare, crowdShare } = STRETCHES[stretch];
  return {
    ...wave,
    monsterCount: Math.round(wave.monsterCount * monsterShare),
    crowdSize: Math.round(wave.crowdSize * crowdShare),
  };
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
  } else if (state.map.arena) {
    share = 1 - average(bossFights().map(bossHealthShare));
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
  if (rideOnTrain()) {
    updateTrain(ride, deltaSeconds);
  }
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
  if (isStopping(ride)) {
    return;
  }
  if (!ride.isWaveRunning) {
    ride.breakSeconds -= deltaSeconds;
    if (ride.breakSeconds <= 0) {
      startWave(ride);
    }
    return;
  }
  if (state.map.arena) {
    if (isFinaleWon()) {
      clearWave(ride);
    }
    return;
  }
  sendMonsters(ride, currentWave(), deltaSeconds);
  sendTwists(ride, deltaSeconds);
  if (countWaveEnemies() === 0 && ride.packsLeft.length === 0 && !nextEvent(ride)) {
    clearWave(ride);
  }
}

/** The train itself, and everything beside it. */
function updateTrain(ride: Ride, deltaSeconds: number) {
  updateStation(ride, deltaSeconds);
  moveScenery(deltaSeconds);
  updateTwists(deltaSeconds);
  updateRival(ride, deltaSeconds);
  updateWagonFire(ride, deltaSeconds);
}

function startWave(ride: Ride) {
  const { name, hint, monsterCount, packs } = currentWave();
  ride.isWaveRunning = true;
  ride.monstersLeft = monsterCount;
  ride.packsLeft = [...packs];
  ride.boardingCooldown = 0;
  ride.twistCooldown = SECONDS_BEFORE_FIRST_TWIST;
  ride.twistCount = 0;
  ride.hasRivalCome = false;
  ride.hasBurned = false;
  sounds.whistle();
  showMessage(name, hint);
}

/** Lets the player collect everything, and brakes if a station comes next. */
function clearWave(ride: Ride) {
  ride.isWaveRunning = false;
  showMessage('Wave cleared');
  cancelTwists(ride);
  dismissRival(ride);
  startMagnet(ride);
  const isLast = state.stage === WAVES.length - 1;
  if (currentWave().endsAtStation && !isLast) {
    approachStation(ride);
  }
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
  state.bonusPicks += ride.stretch ? STRETCHES[ride.stretch].picksPerWave : 1;
  ride.breakSeconds = SECONDS_BETWEEN_WAVES;
  healWithText(state.totals.maxHealth * HEAL_SHARE, 'wave');
}

// ---------- twists ----------

/** The big events have the stage to themselves. */
function canStart(ride: Ride, twist: TwistId) {
  if (ride.rival || ride.wagonFire) {
    return false;
  }
  return twist === 'tunnel' ? !ride.tunnel : !ride.bend;
}

function startTwist(ride: Ride, twist: TwistId) {
  switch (twist) {
    case 'tunnel':
      startTunnel(ride);
      break;
    case 'bend':
      startBend(ride);
      break;
    case 'beam':
      hangBeam(ride);
      break;
  }
}

/** They strictly take turns, so that each of them comes. One that cannot start yet is waited for. */
function sendTwists(ride: Ride, deltaSeconds: number) {
  const event = nextEvent(ride);
  if (event && isEventDue(ride)) {
    makeWayFor(ride, event);
    return;
  }
  const { twists } = currentWave();
  ride.twistCooldown -= deltaSeconds;
  const next = twists[ride.twistCount % twists.length];
  if (!next || ride.twistCooldown > 0 || !canStart(ride, next)) {
    return;
  }
  startTwist(ride, next);
  ride.twistCount++;
  const pauseShare = ride.stretch ? STRETCHES[ride.stretch].twistPauseShare : 1;
  ride.twistCooldown = randomBetween(...SECONDS_BETWEEN_TWISTS) * pauseShare;
}

/** What comes once in some waves: the second train, or a fire. Null if it has been there. */
function nextEvent(ride: Ride) {
  const { hasRival, hasFire } = currentWave();
  if (hasRival && !ride.hasRivalCome) {
    return 'rival';
  }
  return hasFire && !ride.hasBurned ? 'fire' : null;
}

/** It comes when the wave is well under way, or when everyone else is gone. */
function isEventDue(ride: Ride) {
  const isUnderWay = 1 - ride.monstersLeft / currentWave().monsterCount >= EVENT_SHARE;
  return isUnderWay || countWaveEnemies() === 0;
}

/** Waits until nothing else is going on, and begins nothing else before that. */
function makeWayFor(ride: Ride, event: 'rival' | 'fire') {
  if (countWaveEnemies() === 0) {
    shortenTunnel(ride);
  }
  if (ride.bend || ride.tunnel || ride.beams.length > 0) {
    return;
  }
  if (event === 'rival') {
    sendRival(ride, currentWave());
  } else {
    ride.hasBurned = true;
    startWagonFire(ride);
  }
}
