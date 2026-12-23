/**
 * Shieldbearers block every hit from the front. The player can get around them, because they turn
 * slowly, or wear the shield down until it breaks.
 */
import type { Enemy, HitOptions } from '../types/index.ts';
import { sounds } from '../core/sound.ts';
import { clamp, hypot, TAU } from '../core/utils.ts';
import { emitParticles, emitRing } from '../game/effects.ts';
import { state } from '../game/state.ts';

/** Half the width of what a shield covers, in radians. */
const HALF_WIDTH = 1.15;
/** Radians per second. */
const TURN_SPEED = 1.1;
/** Damage a shield can take, compared to the health of whoever carries it. */
const SHIELD_HEALTH = 2;
/** Elites have so much health that the same shield would never break. */
const ELITE_SHIELD_HEALTH = 0.5;
const SECONDS_STUNNED_WHEN_BROKEN = 1.2;
const STEEL_COLOR = '#d5dbe2';

/** The angle between two directions, from -π to π. */
function angleBetween(from: number, to: number) {
  return ((((to - from + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
}

/** A new shield, held towards the player. */
export function createShield(x: number, y: number) {
  return { angle: Math.atan2(state.hero.y - y, state.hero.x - x), strength: 1 };
}

/** Turns the shield towards the player, but only so fast. */
export function turnShield(enemy: Enemy, deltaSeconds: number) {
  if (!enemy.shield || enemy.stunSeconds > 0) {
    return;
  }
  const wantedAngle = Math.atan2(state.hero.y - enemy.y, state.hero.x - enemy.x);
  const maxTurn = TURN_SPEED * deltaSeconds;
  enemy.shield.angle += clamp(angleBetween(enemy.shield.angle, wantedAngle), -maxTurn, maxTurn);
}

/**
 * Whether the shield is in the way of a hit. What comes from no direction, such as smoke, fire or
 * something landing right on top, gets past it.
 */
export function isBlockedByShield(enemy: Enemy, { origin }: HitOptions) {
  if (!enemy.shield || !origin) {
    return false;
  }
  const dx = origin.x - enemy.x;
  const dy = origin.y - enemy.y;
  const isOnTop = hypot(dx, dy) < enemy.radius + 12;
  return !isOnTop && Math.abs(angleBetween(enemy.shield.angle, Math.atan2(dy, dx))) < HALF_WIDTH;
}

/** A blocked hit wears the shield down. When it breaks, its bearer is helpless for a moment. */
export function wearShield(enemy: Enemy, damage: number) {
  const { shield } = enemy;
  if (!shield) {
    return;
  }
  const share = enemy.elite ? ELITE_SHIELD_HEALTH : SHIELD_HEALTH;
  shield.strength -= damage / (enemy.maxHealth * share);
  const x = enemy.x + Math.cos(shield.angle) * enemy.radius;
  const y = enemy.y + Math.sin(shield.angle) * enemy.radius;
  if (shield.strength > 0) {
    emitParticles(x, y, STEEL_COLOR, 2);
    sounds.clank();
    return;
  }
  enemy.shield = undefined;
  enemy.stunSeconds = Math.max(enemy.stunSeconds, SECONDS_STUNNED_WHEN_BROKEN);
  emitParticles(x, y, STEEL_COLOR, 14);
  emitRing(enemy.x, enemy.y, 60, 0.3, STEEL_COLOR);
  sounds.shieldBreak();
}
