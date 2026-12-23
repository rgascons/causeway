/** Acolytes keep their distance and throw slow orbs, which obstacles and closed gates stop. */
import type { EliteEnemy, HordeEnemy } from '../types/index.ts';
import { sounds } from '../core/sound.ts';
import { random, randomBetween } from '../core/utils.ts';
import { toScreen, viewHeight, viewWidth } from '../draw/view.ts';
import { addToTally, hasRouteEffect, state } from '../game/state.ts';
import { TUNING } from '../tuning.ts';

/** Seconds an acolyte visibly charges before it throws. */
export const CAST_SECONDS = 0.65;
const CAST_DISTANCE = 380;
/** Radians between the orbs that elites throw together. */
const ORB_SPREAD = 0.32;

export type Movement = 'approach' | 'stand' | 'retreat';

/** Runs an acolyte's attack, and says how it should move. */
export function updateAcolyte(
  acolyte: HordeEnemy | EliteEnemy,
  distance: number,
  deltaSeconds: number,
): Movement {
  if (acolyte.castSeconds > 0) {
    acolyte.castSeconds -= deltaSeconds;
    if (acolyte.castSeconds <= 0) {
      throwOrbs(acolyte, distance);
    }
    return 'stand';
  }
  if (canCast(acolyte, distance)) {
    acolyte.castSeconds = CAST_SECONDS;
    sounds.cast();
    return 'stand';
  }
  if (distance < 170) {
    return 'retreat';
  }
  return distance < 290 ? 'stand' : 'approach';
}

function canCast(acolyte: HordeEnemy | EliteEnemy, distance: number) {
  const isReady = (acolyte.abilityCooldown ?? 0) <= 0 && acolyte.stunSeconds <= 0;
  if (!isReady || distance >= CAST_DISTANCE || !isOnScreen(acolyte.x, acolyte.y)) {
    return false;
  }
  const casters = state.enemies.filter((enemy) => enemy.castSeconds > 0);
  return casters.length < TUNING.maxCasters * (hasRouteEffect('choir') ? 2 : 1);
}

/** Nobody should be hit by an orb they could not see coming. */
function isOnScreen(x: number, y: number) {
  const [screenX, screenY] = toScreen(x, y);
  return screenX > 20 && screenX < viewWidth - 20 && screenY > 20 && screenY < viewHeight - 10;
}

function throwOrbs(acolyte: HordeEnemy | EliteEnemy, distance: number) {
  const { hero } = state;
  const orbCount = acolyte.elite ? 3 : 1;
  const leadSeconds = random() < 0.5 ? (distance / TUNING.orbSpeed) * 0.6 : 0;
  const targetX = hero.x + hero.velocityX * leadSeconds;
  const targetY = hero.y + hero.velocityY * leadSeconds;
  const angle = Math.atan2(targetY - acolyte.y, targetX - acolyte.x);
  for (let index = 0; index < orbCount; index++) {
    const orbAngle = angle + (index - (orbCount - 1) / 2) * ORB_SPREAD;
    state.orbs.push({
      x: acolyte.x,
      y: acolyte.y,
      velocityX: Math.cos(orbAngle) * TUNING.orbSpeed,
      velocityY: Math.sin(orbAngle) * TUNING.orbSpeed,
      secondsLeft: 2.6,
      damage: acolyte.damage * 0.9,
    });
  }
  acolyte.abilityCooldown = randomBetween(3.4, 5.2) * (hasRouteEffect('choir') ? 0.5 : 1);
  addToTally(state.enemyAttacks, 'acolyte orb', orbCount);
  sounds.orb();
}
