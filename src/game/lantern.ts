/**
 * The lantern: monsters in its light take more damage from everything. With Will-o'-wisps, parts
 * of the player's smoke glow like it and hunt on their own.
 */
import type { Enemy, Position, Wisp } from '../types/index.ts';
import { hypot, TAU } from '../core/utils.ts';
import { canBeHit, damageEnemy } from './combat.ts';
import { state } from './state.ts';

const SECONDS_BETWEEN_BURNS = 0.5;
const WISP_COUNT = 3;
const WISP_SPEED = 215;
/** Wisps look for monsters this far from the player, and otherwise circle around them. */
const WISP_RANGE = 460;
const IDLE_DISTANCE = 120;
const SECONDS_BETWEEN_WISP_HITS = 0.4;

export function lanternRadius() {
  return (150 + 12 * (state.powers.lantern ?? 0)) * state.totals.area;
}

/** The radius of the cloud around a wisp. */
export function wispRadius() {
  return (52 + 3 * (state.powers.smoke ?? 0)) * state.totals.area;
}

function isWithin(enemy: Enemy, place: Position, radius: number) {
  return hypot(enemy.x - place.x, enemy.y - place.y) < radius + enemy.radius * 0.6;
}

/** What damage to an enemy is multiplied by because of the player's light. */
export function lanternMultiplier(enemy: Enemy) {
  const rank = state.powers.lantern;
  if (!rank) {
    return 1;
  }
  const isLit =
    isWithin(enemy, state.hero, lanternRadius()) ||
    state.wisps.some((wisp) => isWithin(enemy, wisp, wispRadius()));
  return isLit ? 1.09 + 0.05 * rank : 1;
}

/** The light also burns a little. */
export function updateLantern(rank: number, deltaSeconds: number) {
  state.lanternCooldown -= deltaSeconds;
  if (state.lanternCooldown > 0) {
    return;
  }
  state.lanternCooldown = SECONDS_BETWEEN_BURNS * state.totals.cooldown;
  for (const enemy of state.enemies) {
    if (canBeHit(enemy) && isWithin(enemy, state.hero, lanternRadius())) {
      damageEnemy(enemy, 2.6 + 0.9 * rank, { source: 'lantern', isRaw: true });
    }
  }
}

/** Moves the wisps to monsters of their own, and hurts everyone in them. */
export function updateWisps(deltaSeconds: number) {
  while (state.wisps.length < WISP_COUNT) {
    state.wisps.push({ x: state.hero.x, y: state.hero.y, hitCooldown: 0 });
  }
  const taken = new Set<Enemy>();
  state.wisps.forEach((wisp, index) => {
    const prey = findPrey(wisp, taken);
    if (prey) {
      taken.add(prey);
    }
    moveWisp(wisp, prey ?? idlePlace(index), deltaSeconds);
    wisp.hitCooldown -= deltaSeconds;
    if (wisp.hitCooldown <= 0) {
      wisp.hitCooldown = SECONDS_BETWEEN_WISP_HITS * state.totals.cooldown;
      hurtInside(wisp);
    }
  });
}

/** The closest monster that no other wisp is after. */
function findPrey(wisp: Wisp, taken: ReadonlySet<Enemy>) {
  const { hero } = state;
  let best: Enemy | undefined;
  let bestDistance = Infinity;
  for (const enemy of state.enemies) {
    const isInRange = hypot(enemy.x - hero.x, enemy.y - hero.y) < WISP_RANGE;
    const distance = hypot(enemy.x - wisp.x, enemy.y - wisp.y);
    if (isInRange && distance < bestDistance && canBeHit(enemy) && !taken.has(enemy)) {
      best = enemy;
      bestDistance = distance;
    }
  }
  return best;
}

function idlePlace(index: number): Position {
  const angle = state.time * 1.2 + (index * TAU) / WISP_COUNT;
  return {
    x: state.hero.x + Math.cos(angle) * IDLE_DISTANCE,
    y: state.hero.y + Math.sin(angle) * IDLE_DISTANCE,
  };
}

function moveWisp(wisp: Wisp, target: Position, deltaSeconds: number) {
  const dx = target.x - wisp.x;
  const dy = target.y - wisp.y;
  const distance = hypot(dx, dy);
  // a player who runs far ahead is caught up with quickly
  const lag = hypot(state.hero.x - wisp.x, state.hero.y - wisp.y);
  const speed = lag > WISP_RANGE ? WISP_SPEED * 3 : WISP_SPEED;
  const step = Math.min(distance, speed * deltaSeconds);
  if (distance > 0) {
    wisp.x += (dx / distance) * step;
    wisp.y += (dy / distance) * step;
  }
}

function hurtInside(wisp: Wisp) {
  const rank = state.powers.smoke ?? 1;
  for (const enemy of state.enemies) {
    if (canBeHit(enemy) && isWithin(enemy, wisp, wispRadius())) {
      enemy.weakenedUntil = state.time + 0.7;
      damageEnemy(enemy, 5.5 + 0.9 * rank, { source: 'wisps' });
    }
  }
}
