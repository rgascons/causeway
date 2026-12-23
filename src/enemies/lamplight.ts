/** Lampkeepers stay behind the others, who take far less damage in the light of their lamps. */
import type { Enemy } from '../types/index.ts';
import { hypot } from '../core/utils.ts';
import { state } from '../game/state.ts';

export const LAMPLIGHT_RADIUS = 185;
/** The share of damage that still gets through to monsters in the light. */
export const LAMPLIGHT_DAMAGE_SHARE = 0.35;
/** Near enough that its light reaches the monsters around the player. */
const RETREAT_DISTANCE = 120;
const STAND_DISTANCE = 185;

export function isLitLamp(enemy: Enemy) {
  return enemy.kind === 'lampkeeper' && !enemy.isDead;
}

/** Notes who stands in the light. Lampkeepers do not protect each other or themselves. */
export function updateLamplight() {
  const lamps = state.enemies.filter(isLitLamp);
  for (const enemy of state.enemies) {
    enemy.isInLamplight =
      enemy.kind !== 'lampkeeper' &&
      lamps.some((lamp) => hypot(lamp.x - enemy.x, lamp.y - enemy.y) < LAMPLIGHT_RADIUS);
  }
}

/** How a lampkeeper moves at this distance from the player. */
export function lampkeeperMovement(distance: number) {
  if (distance < RETREAT_DISTANCE) {
    return 'retreat';
  }
  return distance < STAND_DISTANCE ? 'stand' : 'approach';
}
