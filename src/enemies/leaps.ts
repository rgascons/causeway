/**
 * Leaps and slams: a monster winds up, jumps to a marked spot, and is stuck for a moment if it
 * misses. Runners and brutes leap once, diggers burst out of the ground, and yellow
 * elites chain a few leaps, except for the Hauler, who has his hook.
 */
import type { EliteEnemy, HordeEnemy, Leap, MonsterLeapType } from '../types/index.ts';
import { sounds } from '../core/sound.ts';
import { hypot, random, randomBetween } from '../core/utils.ts';
import { LEAP_TYPES } from '../data/monsters.ts';
import { damageHero } from '../game/combat.ts';
import { emitRing, shakeScreen } from '../game/effects.ts';
import { addToTally, state } from '../game/state.ts';
import { TUNING } from '../tuning.ts';
import { cellAt, CELL_SIZE, isCellOpen } from '../world/grid.ts';
import { burstOut, tunnelToBurst } from './digger.ts';
import { landWithPowder } from './powder.ts';
import { isTwinLeaping } from './twins.ts';

type LeapingEnemy = HordeEnemy | EliteEnemy;
type MonsterLeap = Leap<MonsterLeapType>;

function leapTypeOf(enemy: LeapingEnemy): MonsterLeapType | null {
  if (enemy.kind === 'digger') {
    return enemy.isBuried ? LEAP_TYPES.digger : null;
  }
  if (enemy.elite && enemy.modifiers.includes('blinking')) {
    return null; // these teleport instead
  }
  if (enemy.kind === 'hauler') {
    return null; // he throws his hook
  }
  if (enemy.elite === 'yellow') {
    return enemy.kind === 'twin' ? LEAP_TYPES.twin : LEAP_TYPES.elite;
  }
  if (enemy.kind === 'runner' || enemy.kind === 'brute' || enemy.kind === 'powderCarrier') {
    return LEAP_TYPES[enemy.kind];
  }
  return null;
}

/**
 * Ordinary monsters take turns, so that the screen stays readable. Yellow elites do not wait,
 * except for twins, who wait for each other.
 */
function isItsTurn(enemy: LeapingEnemy) {
  if (enemy.elite === 'yellow') {
    return !isTwinLeaping(enemy);
  }
  const leapers = state.enemies.filter((other) => other.leap && other.elite !== 'yellow');
  return state.leapCooldown <= 0 && leapers.length < TUNING.maxLeapers;
}

/** Whether the way to the player is about as short on foot as it is through the air. */
function hasClearWay(enemy: LeapingEnemy, distance: number) {
  const steps = state.map.stepsToHero[cellAt(enemy.x, enemy.y)];
  return steps !== undefined && steps >= 0 && steps * CELL_SIZE <= distance * 1.7 + 60;
}

/** Starts a leap at the player if everything allows it. */
export function tryStartLeap(enemy: LeapingEnemy, distance: number) {
  const type = leapTypeOf(enemy);
  const isReady = !enemy.leap && enemy.stunSeconds <= 0 && (enemy.abilityCooldown ?? 0) <= 0;
  if (!type || !isReady || distance < type.minDistance || distance > type.maxDistance) {
    return;
  }
  if (!isItsTurn(enemy) || !hasClearWay(enemy, distance)) {
    return;
  }
  const leap: MonsterLeap = {
    type,
    leapsLeft: chainLength(enemy),
    phase: 'windUp',
    secondsLeft: 0,
    totalSeconds: 0,
    x: 0,
    y: 0,
    velocityX: 0,
    velocityY: 0,
  };
  enemy.leap = leap;
  aimLeap(enemy, leap, type.windUpSeconds);
  state.leapCooldown = TUNING.leapInterval;
}

/** How many leaps follow the first one. */
function chainLength(enemy: LeapingEnemy) {
  if (enemy.elite !== 'yellow') {
    return 0;
  }
  if (enemy.kind === 'twin') {
    return enemy.isFurious ? 2 : 0;
  }
  return enemy.modifiers.length > 2 ? 2 : 1;
}

/**
 * Marks where the leap will land. Some aim at the player, and some at where the player will be if
 * they keep going, so running in a straight line is not always safe.
 */
function aimLeap(enemy: LeapingEnemy, leap: MonsterLeap, windUpSeconds: number) {
  const { hero } = state;
  const totalSeconds = windUpSeconds + leap.type.airSeconds;
  const aimsAhead = random() < (enemy.kind === 'runner' ? 0.6 : 0.5);
  const leadSeconds = aimsAhead ? totalSeconds * randomBetween(0.75, 1.05) : 0;
  const aheadX = hero.x + hero.velocityX * leadSeconds;
  const aheadY = hero.y + hero.velocityY * leadSeconds;
  const isOnPath = isCellOpen(cellAt(aheadX, aheadY));

  leap.x = isOnPath ? aheadX : hero.x;
  leap.y = isOnPath ? aheadY : hero.y;
  leap.phase = 'windUp';
  leap.secondsLeft = windUpSeconds;
  leap.totalSeconds = totalSeconds;
  addToTally(state.enemyAttacks, leap.type.name);
  sounds.crouch();
}

/** Carries on with a leap: the wind-up, the flight, and the landing. */
export function updateLeap(enemy: LeapingEnemy, leap: MonsterLeap, deltaSeconds: number) {
  if (leap.phase === 'windUp' && enemy.isBuried) {
    tunnelToBurst(enemy, leap, deltaSeconds);
  }
  leap.secondsLeft -= deltaSeconds;
  if (leap.phase === 'windUp') {
    if (leap.secondsLeft <= 0) {
      if (enemy.isBuried) {
        burstOut(enemy);
      }
      leap.phase = 'air';
      leap.secondsLeft = leap.type.airSeconds;
      leap.velocityX = (leap.x - enemy.x) / leap.type.airSeconds;
      leap.velocityY = (leap.y - enemy.y) / leap.type.airSeconds;
    }
    return;
  }
  enemy.x += leap.velocityX * deltaSeconds;
  enemy.y += leap.velocityY * deltaSeconds;
  if (leap.secondsLeft <= 0) {
    land(enemy, leap);
  }
}

function land(enemy: LeapingEnemy, leap: MonsterLeap) {
  if (enemy.kind === 'powderCarrier') {
    landWithPowder(enemy);
    return;
  }
  const { type } = leap;
  const { hero } = state;
  const isOnHero = hypot(hero.x - enemy.x, hero.y - enemy.y) < type.landingRadius + 8;
  const hasHurt = isOnHero && damageHero(enemy.damage * type.damageMultiplier, type.name, enemy);
  enemy.contactCooldown = 0.7;

  if (!hasHurt && leap.leapsLeft > 0) {
    leap.leapsLeft--;
    aimLeap(enemy, leap, type.chainWindUpSeconds ?? type.windUpSeconds);
  } else {
    enemy.leap = null;
    enemy.abilityCooldown = randomBetween(...type.cooldownRange);
    enemy.stunSeconds = hasHurt ? 0.2 : missStunSeconds(type);
  }
  if (enemy.kind === 'brute') {
    sounds.slam();
    shakeScreen(4);
  }
  emitRing(enemy.x, enemy.y, type.landingRadius, 0.22, '#fff3e0', true);
}

/**
 * Monsters that chain their leaps are stuck for longer when the last one misses. Ruthless items
 * double it for everyone.
 */
function missStunSeconds(type: MonsterLeapType) {
  const seconds = type.chainWindUpSeconds ? 1.2 : TUNING.missStunSeconds;
  return state.totals.ruthless ? seconds * 2 : seconds;
}
