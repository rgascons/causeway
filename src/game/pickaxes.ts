/**
 * Pickaxes: they fly out, hit everything on the way, and hit it again as they come back. With
 * Lightning rods they stick in the ground for a while, and lightning jumps between them.
 */
import type { Pickaxe, Point } from '../types/index.ts';
import { sounds } from '../core/sound.ts';
import { hypot, randomBetween } from '../core/utils.ts';
import { closestPointOnLine, distanceToGround } from '../world/geometry.ts';
import { canBeHit, damageEnemy } from './combat.ts';
import { emitParticles } from './effects.ts';
import { findNearestEnemies } from './powers.ts';
import { state } from './state.ts';

const PICKAXE_SPEED = 540;
const THROW_RANGE = 430;
const FLIGHT_DISTANCE = 340;
const HIT_DISTANCE = 20;
const CATCH_DISTANCE = 26;
const STUCK_SECONDS = 2.4;
const EDGE_MARGIN = 14;
const SECONDS_BETWEEN_STRIKES = 0.45;
/** Lightning hits everyone this close to its way from rod to rod. */
const LIGHTNING_WIDTH = 34;

/** Throws pickaxes at the nearest enemies. Returns false if there are none. */
export function throwPickaxes(rank: number) {
  const { hero } = state;
  const count = 1 + Math.floor(rank / 3);
  const targets = findNearestEnemies(hero.x, hero.y, THROW_RANGE, count);
  if (targets.length === 0) {
    return false;
  }
  for (let index = 0; index < count; index++) {
    const target = targets[index % targets.length];
    const spread = index >= targets.length ? randomBetween(-0.5, 0.5) : 0;
    const angle = Math.atan2(target.y - hero.y, target.x - hero.x) + spread;
    state.pickaxes.push({
      x: hero.x,
      y: hero.y,
      velocityX: Math.cos(angle) * PICKAXE_SPEED,
      velocityY: Math.sin(angle) * PICKAXE_SPEED,
      phase: 'out',
      secondsLeft: (FLIGHT_DISTANCE * state.totals.area) / PICKAXE_SPEED,
      damage: 14 + 3.6 * rank,
      alreadyHit: new Set(),
    });
  }
  sounds.throwPickaxe();
  return true;
}

/** Moves the pickaxes, and lets lightning jump between those that are stuck. */
export function updatePickaxes(deltaSeconds: number) {
  for (const pickaxe of state.pickaxes) {
    pickaxe.secondsLeft -= deltaSeconds;
    if (pickaxe.phase === 'stuck') {
      if (pickaxe.secondsLeft <= 0) {
        comeBack(pickaxe);
      }
      continue;
    }
    if (pickaxe.phase === 'back') {
      aimAtHero(pickaxe);
    } else if (pickaxe.secondsLeft <= 0 || isLeavingGround(pickaxe)) {
      turnAround(pickaxe);
      continue;
    }
    pickaxe.x += pickaxe.velocityX * deltaSeconds;
    pickaxe.y += pickaxe.velocityY * deltaSeconds;
    hitEnemies(pickaxe);
  }
  state.pickaxes = state.pickaxes.filter(({ phase }) => phase !== 'caught');
  if (state.evolutions.chain) {
    strikeBetweenRods(deltaSeconds);
  }
}

/** Rods need ground to stick in, so they stop at its edge. Other pickaxes simply fly on. */
function isLeavingGround({ x, y }: Pickaxe) {
  const isRod = Boolean(state.evolutions.chain);
  return isRod && distanceToGround(state.map.ground, x, y) > -EDGE_MARGIN;
}

function turnAround(pickaxe: Pickaxe) {
  if (!state.evolutions.chain) {
    comeBack(pickaxe);
    return;
  }
  pickaxe.phase = 'stuck';
  pickaxe.secondsLeft = STUCK_SECONDS;
  emitParticles(pickaxe.x, pickaxe.y, '#d7b6ff', 5);
}

/** On its way back it can hit everyone once more. */
function comeBack(pickaxe: Pickaxe) {
  pickaxe.phase = 'back';
  pickaxe.alreadyHit.clear();
}

function aimAtHero(pickaxe: Pickaxe) {
  const { hero } = state;
  const dx = hero.x - pickaxe.x;
  const dy = hero.y - pickaxe.y;
  const distance = hypot(dx, dy);
  if (distance < CATCH_DISTANCE) {
    pickaxe.phase = 'caught';
    return;
  }
  // faster than on the way out, so that it always catches up with a running player
  pickaxe.velocityX = (dx / distance) * PICKAXE_SPEED * 1.15;
  pickaxe.velocityY = (dy / distance) * PICKAXE_SPEED * 1.15;
}

function hitEnemies(pickaxe: Pickaxe) {
  for (const enemy of state.enemies) {
    const isTouching =
      hypot(enemy.x - pickaxe.x, enemy.y - pickaxe.y) < enemy.radius + HIT_DISTANCE;
    if (!isTouching || !canBeHit(enemy) || pickaxe.alreadyHit.has(enemy)) {
      continue;
    }
    pickaxe.alreadyHit.add(enemy);
    damageEnemy(enemy, pickaxe.damage, {
      source: 'pickaxes',
      // from where it came, so on its way back it gets behind shields
      origin: { x: enemy.x - pickaxe.velocityX, y: enemy.y - pickaxe.velocityY },
      knockbackX: pickaxe.velocityX * 0.12,
      knockbackY: pickaxe.velocityY * 0.12,
    });
  }
}

/** Lightning rods: from the player to the first rod, and on from rod to rod. */
function strikeBetweenRods(deltaSeconds: number) {
  state.rodCooldown -= deltaSeconds;
  const rods = state.pickaxes.filter(({ phase }) => phase === 'stuck');
  if (state.rodCooldown > 0 || rods.length === 0) {
    return;
  }
  state.rodCooldown = SECONDS_BETWEEN_STRIKES * state.totals.cooldown;
  const points: Point[] = [state.hero, ...rods].map(({ x, y }) => [x, y]);
  state.effects.push({ kind: 'arc', points, secondsLeft: 0.2, totalSeconds: 0.2 });
  sounds.rods();

  const rank = state.powers.chain ?? 1;
  const width = LIGHTNING_WIDTH * state.totals.area;
  for (const enemy of state.enemies) {
    if (!canBeHit(enemy)) {
      continue;
    }
    // everyone is struck once, by whichever stretch comes closest
    const origin = findStrike(points, enemy, width + enemy.radius);
    if (origin) {
      damageEnemy(enemy, 12 + 4 * rank, { source: 'rods', origin });
    }
  }
}

/** The point of the lightning that hits something at this place, or null if it is too far away. */
function findStrike(points: Point[], { x, y }: { x: number; y: number }, reach: number) {
  for (let index = 1; index < points.length; index++) {
    const point = closestPointOnLine(...points[index - 1], ...points[index], x, y);
    if (hypot(point.x - x, point.y - y) < reach) {
      return point;
    }
  }
  return null;
}
