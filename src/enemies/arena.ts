/** The boss arena: staying inside it, breaking its columns, and the drowned who climb into it. */
import type { Circle, Obstacle, Position } from '../types/index.ts';
import { hypot, random, randomBetween, TAU } from '../core/utils.ts';
import { emitParticles, emitRing } from '../game/effects.ts';
import { state } from '../game/state.ts';
import { cellCenter } from '../world/grid.ts';
import { isWalkable } from '../world/map.ts';
import { spawnEnemy } from './spawn.ts';
import { keepOnGround } from '../world/paths.ts';

const DROWNED_COLOR = '#5c9a92';
/** The drowned never climb out closer to the player than this. */
const MIN_DISTANCE_TO_HERO = 270;
const PLACE_ATTEMPTS = 20;

/** The arena of the current map, which only the last one has. */
export function getArena(): Circle {
  const { arena } = state.map;
  if (!arena) {
    throw new Error('This map has no boss arena');
  }
  return arena;
}

/** Moves something back to within a distance of the middle. Returns whether it had to. */
export function clampToArena(position: Position, maxDistance: number) {
  const arena = getArena();
  const distance = hypot(position.x - arena.x, position.y - arena.y);
  if (distance <= maxDistance) {
    return false;
  }
  position.x = arena.x + ((position.x - arena.x) / distance) * maxDistance;
  position.y = arena.y + ((position.y - arena.y) / distance) * maxDistance;
  return true;
}

/** An angle, seen from the middle, where the rim is not right beside the player. */
function pickRimAngle() {
  const arena = getArena();
  const { hero } = state;
  let angle = 0;
  for (let attempt = 0; attempt < PLACE_ATTEMPTS; attempt++) {
    angle = random() * TAU;
    const x = arena.x + Math.cos(angle) * (arena.radius - 50);
    const y = arena.y + Math.sin(angle) * (arena.radius - 50);
    if (hypot(x - hero.x, y - hero.y) > MIN_DISTANCE_TO_HERO) {
      break;
    }
  }
  return angle;
}

/** A group of the drowned climbs out together at the rim. */
export function raiseDrowned(count: number) {
  const arena = getArena();
  const groupAngle = pickRimAngle();
  for (let index = 0; index < count; index++) {
    const angle = groupAngle + randomBetween(-0.45, 0.45);
    const distance = arena.radius - randomBetween(30, 80);
    const enemy = spawnEnemy(
      random() < 0.4 ? 'runner' : 'grunt',
      arena.x + Math.cos(angle) * distance,
      arena.y + Math.sin(angle) * distance,
      { isDrowned: true },
    );
    keepOnGround(enemy, enemy.radius);
    emitParticles(enemy.x, enemy.y, DROWNED_COLOR, 3);
  }
}

/** Everything still standing falls at once, when the boss does. */
export function fellEveryone() {
  for (const enemy of state.enemies) {
    if (!enemy.isDead) {
      enemy.isDead = true;
      emitParticles(enemy.x, enemy.y, DROWNED_COLOR, 4);
    }
  }
}

/** Takes a column out of the arena, and makes the ground under it walkable. */
export function breakColumn(column: Obstacle) {
  const { map } = state;
  map.obstacles = map.obstacles.filter((obstacle) => obstacle !== column);
  for (const color of ['#a7a492', '#d9d6c3', '#a7a492']) {
    emitParticles(column.x, column.y, color, 12);
  }
  emitRing(column.x, column.y, 110, 0.35, '#f3ead8', true);
  for (let cell = 0; cell < map.walkable.length; cell++) {
    const [x, y] = cellCenter(map, cell);
    if (hypot(x - column.x, y - column.y) < 110 && isWalkable(map, x, y)) {
      map.walkable[cell] = 1;
    }
  }
  state.pathfindingCooldown = 0;
}
