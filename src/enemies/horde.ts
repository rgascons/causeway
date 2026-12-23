/**
 * The ordinary monsters. Each zone, the stretch between two gates, is stocked once: groups that
 * wait along the path, and a reserve that ambushes the player. A player who lingers after that
 * meets the drowned, who are worth nothing and get tougher over time.
 */
import type { EliteKind, HordeKind, Point } from '../types/index.ts';
import { clamp, random, randomBetween } from '../core/utils.ts';
import { MONSTERS } from '../data/monsters.ts';
import { TILESETS } from '../data/tiles.ts';
import {
  currentAct,
  currentMapIndex,
  hasRouteEffect,
  healthScaleAt,
  state,
} from '../game/state.ts';
import { TUNING } from '../tuning.ts';
import { showMessage } from '../ui/hud.ts';
import { HORDE_MIXES } from './horde-mixes.ts';
import { findSpawnPoint, setMaxHealth, spawnNear } from './spawn.ts';

const SPAWN_INTERVAL = 0.55;
/** Progress along the map that counts as moving on. */
const LINGER_PROGRESS = 0.012;
const MAX_DROWNED = 70;
const SECONDS_BETWEEN_WARNINGS = 40;
/** Runners stay away for this long at the start of a run. */
const SECONDS_BEFORE_RUNNERS = 15;
/** Groups of these are smaller: the share of the usual size. */
const GROUP_SHARES: Partial<Record<HordeKind, number>> = {
  brute: 1 / 3,
  digger: 0.6,
  shieldbearer: 0.35,
  powderCarrier: 0.35,
};
/** These come with grunts, who make up for the rest of the group. */
const GROUPS_WITH_GRUNTS: HordeKind[] = ['shieldbearer', 'powderCarrier'];
/** The most of these that ambush the player together. */
const MAX_AMBUSHERS: Partial<Record<HordeKind, number>> = {
  brute: 2,
  acolyte: 2,
  shieldbearer: 2,
  powderCarrier: 3,
  digger: 4,
};
/** Chance of each of the three acolytes that the Dark choir curse adds to a group. */
const CHOIR_CHANCE = 0.6;

/** Health scale of the pack that guards a gate. */
export function guardHealthLevel(mapIndex: number, gateIndex: number, kind: EliteKind) {
  const { startProgress } = currentAct();
  if (mapIndex === 0) {
    return TUNING.firstMapGuardLevels[gateIndex] * TUNING.enemyHealthScale(startProgress);
  }
  const scale = TUNING.enemyHealthScale(startProgress + mapIndex + (gateIndex + 1) * 0.24);
  return scale * (kind === 'blue' ? 1.3 : 1) * TUNING.guardHealthShare;
}

/** The point on the middle of the path at a given distance from its start. */
function pointAlongPath(distance: number): Point {
  const { corners, cornerDistances } = state.map;
  const nextCorner = cornerDistances.findIndex((cornerDistance) => cornerDistance > distance);
  const segment = clamp(nextCorner - 1, 0, corners.length - 2);
  const segmentLength = cornerDistances[segment + 1] - cornerDistances[segment];
  const fraction = (distance - cornerDistances[segment]) / segmentLength;
  const [startX, startY] = corners[segment];
  const [endX, endY] = corners[segment + 1];
  return [startX + (endX - startX) * fraction, startY + (endY - startY) * fraction];
}

/** Zones counted over the whole act, so later zones are always harder. */
function overallZone(zone: number) {
  return zone + currentMapIndex();
}

/** Stocks a zone with its waiting groups and its reserve. */
export function populateZone(zone: number) {
  const { map } = state;
  const start = zone > 0 ? map.gates[zone - 1].distanceAlongPath + 260 : 520;
  const end = (map.gates[zone]?.distanceAlongPath ?? map.length) - 230;
  state.zone = zone;
  state.reserves = TUNING.ambushEnemies(overallZone(zone));
  state.roamingPacksLeft = TUNING.roamingPacksPerZone;
  state.lingerSeconds = 0;

  let remaining = TUNING.waitingEnemies(overallZone(zone));
  while (remaining > 0) {
    const distance = randomBetween(start, end);
    const groupSize = Math.min(remaining, Math.floor(randomBetween(5, 10)));
    remaining -= groupSize;
    placeWaitingGroup(zone, distance, groupSize);
  }
}

/** After the first zone of an act, every kind of monster may turn up. */
function isLateZone(zone: number) {
  return overallZone(zone) > 0;
}

/** Puts a sleeping group on the path, sometimes with others behind it. */
function placeWaitingGroup(zone: number, distance: number, groupSize: number) {
  const mix = HORDE_MIXES[currentAct().monsters];
  const isLate = isLateZone(zone);
  const kind = mix.pickWaiting(random(), isLate);
  const [pathX, pathY] = pointAlongPath(distance);
  const x = pathX + randomBetween(-110, 110);
  const y = pathY + randomBetween(-110, 110);
  const healthScale = healthScaleAt(distance / state.map.length + currentMapIndex());
  const placeEnemy = (enemyKind: HordeKind) => {
    const enemy = spawnNear(enemyKind, x, y, 60, { isAsleep: true });
    setMaxHealth(enemy, MONSTERS[enemyKind].health * healthScale);
  };

  const count = Math.ceil(groupSize * (GROUP_SHARES[kind] ?? 1));
  const gruntCount = GROUPS_WITH_GRUNTS.includes(kind) ? groupSize - count : 0;
  for (let index = 0; index < count + gruntCount; index++) {
    placeEnemy(index < count ? kind : 'grunt');
  }
  if (!isLate) {
    return;
  }
  if (hasRouteEffect('choir')) {
    for (let index = 0; index < 3; index++) {
      if (random() < CHOIR_CHANCE) {
        placeEnemy('acolyte');
      }
    }
  }
  for (const [companion, chance] of mix.companions) {
    const isInChoir = companion === 'acolyte' && hasRouteEffect('choir');
    if (!isInChoir && random() < chance) {
      placeEnemy(companion);
    }
  }
}

/** Counts how long the player has gone without progress. */
function updateLingering(deltaSeconds: number) {
  if (state.bestProgress > state.lingerMark + LINGER_PROGRESS) {
    state.lingerMark = state.bestProgress;
    state.lingerSeconds = 0;
  } else {
    state.lingerSeconds += deltaSeconds;
  }
}

/** Sends ambushes from the reserve, and the drowned after a player who lingers. */
export function updateHordeSpawns(deltaSeconds: number) {
  updateLingering(deltaSeconds);
  if (state.bossFight) {
    return;
  }
  state.spawnCooldown -= deltaSeconds;
  if (state.spawnCooldown > 0) {
    return;
  }
  state.spawnCooldown = SPAWN_INTERVAL;

  const awake = state.enemies.filter((enemy) => !enemy.elite && !enemy.isAsleep);
  const drownedCount = awake.filter((enemy) => enemy.isDrowned).length;
  sendAmbush(awake.length - drownedCount);
  raiseDrownedBehind(drownedCount);
}

function pickAmbushKind(): HordeKind {
  const mix = HORDE_MIXES[currentAct().monsters];
  const kind = mix.pickAmbush(random(), isLateZone(state.zone));
  return kind === 'runner' && state.time <= SECONDS_BEFORE_RUNNERS ? 'grunt' : kind;
}

function sendAmbush(awakeCount: number) {
  const progress = state.bestProgress + currentMapIndex() * 0.4;
  const wantedCount = Math.min(TUNING.maxHorde, TUNING.hordeSize(progress));
  if (state.reserves <= 0 || awakeCount >= wantedCount) {
    return;
  }
  const { ambushesFromAhead = 0.75 } = TILESETS[state.route.tile];
  const spawnPoint = findSpawnPoint(28, random() < ambushesFromAhead ? 1 : -1);
  if (!spawnPoint) {
    return;
  }
  const groupSize = Math.floor(
    Math.min(state.reserves, wantedCount - awakeCount, randomBetween(4, 9)),
  );
  const kind = pickAmbushKind();
  const count = Math.min(MAX_AMBUSHERS[kind] ?? groupSize, groupSize);
  state.reserves -= count;
  for (let index = 0; index < count; index++) {
    spawnNear(kind, ...spawnPoint, 45);
  }
}

function raiseDrownedBehind(drownedCount: number) {
  const secondsOverLimit = state.lingerSeconds - TUNING.lingerLimit;
  const wantedCount = Math.min(MAX_DROWNED, 6 + secondsOverLimit * 1.1);
  if (secondsOverLimit <= 0 || drownedCount >= wantedCount) {
    return;
  }
  if (state.lingerWarnedAt === 0 || state.time - state.lingerWarnedAt > SECONDS_BETWEEN_WARNINGS) {
    state.lingerWarnedAt = state.time;
    showMessage(currentAct().lingerWarning);
  }
  const spawnPoint = findSpawnPoint(24, -1);
  if (!spawnPoint) {
    return;
  }
  for (let index = 0; index < 4; index++) {
    const kind = random() < 0.4 ? 'runner' : 'grunt';
    const enemy = spawnNear(kind, ...spawnPoint, 45, { xp: 0, isDrowned: true });
    setMaxHealth(enemy, enemy.maxHealth * (1 + secondsOverLimit / 25));
    enemy.damage *= 1 + secondsOverLimit / 60;
  }
}
