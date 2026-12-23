/** Moving around the current map: staying on the ground, the way to the player, and progress. */
import type { Capsule, Point, Position } from '../types/index.ts';
import { hypot } from '../core/utils.ts';
import { state } from '../game/state.ts';
import { closestPointInCapsule, closestPointOnLine, distanceToCapsule } from './geometry.ts';
import { cellAt, cellCenter, isCellOpen } from './grid.ts';

/** Cells farther than this many steps from the player are not searched. */
const MAX_STEPS = 90;
/** Half the thickness of a closed gate. */
const GATE_HALF_DEPTH = 20;

/** Something that moves over the ground. */
interface Body extends Position {
  /** The piece of ground it last stood on, looked at first because it is usually still right. */
  lastGround?: Capsule;
}

/** A cell the search can start from: the player's own, or an open one right beside it. */
function findStartCell() {
  const { columns } = state.map;
  const heroCell = cellAt(state.hero.x, state.hero.y);
  const neighbours = [
    1,
    -1,
    columns,
    -columns,
    columns + 1,
    columns - 1,
    -columns + 1,
    -columns - 1,
  ];
  return [0, ...neighbours].map((offset) => heroCell + offset).find(isCellOpen);
}

/**
 * Works out how many steps every cell is from the player, by spreading out from them one step at
 * a time. All monsters share the result, however many there are.
 */
export function updatePathfinding() {
  const { map } = state;
  const { stepsToHero, reachableCells, columns } = map;
  const startCell = findStartCell();
  stepsToHero.fill(-1);
  if (startCell === undefined) {
    return;
  }
  stepsToHero[startCell] = 0;
  reachableCells[0] = startCell;
  let foundCount = 1;
  for (let index = 0; index < foundCount; index++) {
    const cell = reachableCells[index];
    const steps = stepsToHero[cell] + 1;
    if (steps > MAX_STEPS) {
      break;
    }
    for (const offset of [1, -1, columns, -columns]) {
      const next = cell + offset;
      if (stepsToHero[next] === -1 && isCellOpen(next)) {
        stepsToHero[next] = steps;
        reachableCells[foundCount] = next;
        foundCount++;
      }
    }
  }
  map.reachableCount = foundCount;
}

/** The direction to walk in to reach the player, or null if there is no better cell nearby. */
export function directionToHero({ x, y }: Position): Point | null {
  const { map } = state;
  const { stepsToHero, columns } = map;
  const cell = cellAt(x, y);
  if (cell < 0) {
    return null;
  }
  let fewestSteps = stepsToHero[cell] < 0 ? Infinity : stepsToHero[cell];
  let bestCell = -1;
  for (let rowOffset = -1; rowOffset <= 1; rowOffset++) {
    for (let columnOffset = -1; columnOffset <= 1; columnOffset++) {
      const neighbour = cell + rowOffset * columns + columnOffset;
      const steps = stepsToHero[neighbour] ?? -1;
      const isDiagonal = rowOffset !== 0 && columnOffset !== 0;
      // a diagonal step must not cut a corner
      const cutsCorner =
        isDiagonal &&
        (stepsToHero[cell + columnOffset] < 0 || stepsToHero[cell + rowOffset * columns] < 0);
      if (steps >= 0 && steps < fewestSteps && !cutsCorner) {
        fewestSteps = steps;
        bestCell = neighbour;
      }
    }
  }
  if (bestCell < 0) {
    return null;
  }
  const [targetX, targetY] = cellCenter(map, bestCell);
  const length = hypot(targetX - x, targetY - y) || 1;
  return [(targetX - x) / length, (targetY - y) / length];
}

/**
 * Pushes a body out of obstacles and closed gates, and back onto the path. `canCrossHoles` is for
 * a player who is dodging: that carries them over a hole.
 */
export function keepOnGround(body: Body, radius: number, canCrossHoles = false) {
  pushOutOfObstacles(body, radius, canCrossHoles);
  pushOutOfGates(body, radius);
  pullOntoPath(body, radius);
}

function pushOutOfObstacles(body: Body, radius: number, canCrossHoles: boolean) {
  for (const obstacle of state.map.obstacles) {
    if (canCrossHoles && obstacle.kind === 'hole') {
      continue;
    }
    const dx = body.x - obstacle.x;
    const dy = body.y - obstacle.y;
    const minDistance = obstacle.radius + radius;
    if (Math.abs(dx) >= minDistance || Math.abs(dy) >= minDistance) {
      continue;
    }
    const distance = hypot(dx, dy);
    if (distance < minDistance) {
      // from the exact middle, any direction will do
      const directionX = distance > 0 ? dx / distance : 1;
      const directionY = distance > 0 ? dy / distance : 0;
      body.x = obstacle.x + directionX * minDistance;
      body.y = obstacle.y + directionY * minDistance;
    }
  }
}

function pushOutOfGates(body: Body, radius: number) {
  const minDistance = GATE_HALF_DEPTH + radius;
  for (const gate of state.map.gates) {
    if (gate.isOpen) {
      continue;
    }
    const dx = body.x - gate.x;
    const dy = body.y - gate.y;
    const along = dx * gate.directionX + dy * gate.directionY;
    const across = dx * gate.normalX + dy * gate.normalY;
    if (Math.abs(along) < minDistance && Math.abs(across) < gate.halfWidth + 20) {
      // back to the side it came from
      const push = (along < 0 ? -minDistance : minDistance) - along;
      body.x += gate.directionX * push;
      body.y += gate.directionY * push;
    }
  }
}

function pullOntoPath(body: Body, radius: number) {
  if (body.lastGround && distanceToCapsule(body.lastGround, body.x, body.y) <= -radius) {
    return;
  }
  let closestDistance = Infinity;
  let closestGround: Capsule | undefined;
  for (const capsule of state.map.ground) {
    const distance = distanceToCapsule(capsule, body.x, body.y);
    if (distance <= -radius) {
      body.lastGround = capsule;
      return;
    }
    if (distance < closestDistance) {
      closestDistance = distance;
      closestGround = capsule;
    }
  }
  if (!closestGround) {
    return;
  }
  const point = closestPointInCapsule(closestGround, body.x, body.y);
  const distance = hypot(body.x - point.x, body.y - point.y) || 1;
  const allowedDistance = closestGround.radius - radius;
  body.x = point.x + ((body.x - point.x) / distance) * allowedDistance;
  body.y = point.y + ((body.y - point.y) / distance) * allowedDistance;
}

/** How far along the path a point is, from 0 at the start to 1 at the exit. */
export function progressAt(x = state.hero.x, y = state.hero.y) {
  const { corners, cornerDistances, length } = state.map;
  let closestDistance = Infinity;
  let distanceAlongPath = 0;
  for (let segment = 0; segment < corners.length - 1; segment++) {
    const point = closestPointOnLine(...corners[segment], ...corners[segment + 1], x, y);
    const distance = hypot(x - point.x, y - point.y);
    if (distance < closestDistance) {
      const segmentLength = cornerDistances[segment + 1] - cornerDistances[segment];
      closestDistance = distance;
      distanceAlongPath = cornerDistances[segment] + point.fraction * segmentLength;
    }
  }
  return distanceAlongPath / length;
}
