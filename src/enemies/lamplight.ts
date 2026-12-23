/** Lampkeepers stay behind the others, who take far less damage in the light of their lamps. */
import type { Enemy } from '../types/index.ts';
import { hypot } from '../core/utils.ts';
import { state } from '../game/state.ts';

export const LAMPLIGHT_RADIUS = 185;
/** The share of damage that still gets through to monsters in the light. */
const LAMPLIGHT_DAMAGE_SHARE = 0.35;
/** The Foreman has to lose his lamp before anything really hurts him. */
const LIT_BOSS_DAMAGE_SHARE = 0.01;
/** Near enough that its light reaches the monsters around the player. */
const RETREAT_DISTANCE = 120;
const STAND_DISTANCE = 185;

/** What damage to an enemy is multiplied by, depending on the light it stands in. */
export function lamplightMultiplier(enemy: Enemy) {
  if (enemy.isBoss) {
    // asked directly, so that he is protected from the very moment he comes out of the ground
    return state.bossFight?.lampOffSeconds === 0 ? LIT_BOSS_DAMAGE_SHARE : 1;
  }
  return enemy.isInLamplight ? LAMPLIGHT_DAMAGE_SHARE : 1;
}

/** Lampkeepers are lit lamps, and so is the Foreman until someone puts his lamp out. */
export function isLitLamp(enemy: Enemy) {
  if (enemy.isBoss) {
    return state.bossFight?.lampOffSeconds === 0 && !enemy.isBuried && !enemy.isDead;
  }
  return enemy.kind === 'lampkeeper' && !enemy.isDead;
}

/**
 * Notes who stands in the light. Lampkeepers do not protect each other or themselves, but the
 * Foreman's lamp protects him too.
 */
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
