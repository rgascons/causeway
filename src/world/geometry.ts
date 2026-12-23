/** Geometry of the walkable ground, which is made of capsules: lines with rounded ends. */
import type { Capsule } from '../types/index.ts';
import { clamp, hypot } from '../core/utils.ts';

/**
 * The point of a line that is closest to (x, y), and how far along the line it is: 0 at the start
 * and 1 at the end.
 */
export function closestPointOnLine(
  startX: number,
  startY: number,
  endX: number,
  endY: number,
  x: number,
  y: number,
) {
  const dx = endX - startX;
  const dy = endY - startY;
  const lengthSquared = dx * dx + dy * dy;
  const fraction = lengthSquared
    ? clamp(((x - startX) * dx + (y - startY) * dy) / lengthSquared, 0, 1)
    : 0;
  return { x: startX + dx * fraction, y: startY + dy * fraction, fraction };
}

/** The point on a capsule's middle line that is closest to (x, y). */
export function closestPointInCapsule(capsule: Capsule, x: number, y: number) {
  const { startX, startY, endX, endY } = capsule;
  return closestPointOnLine(startX, startY, endX, endY, x, y);
}

/** The distance to the edge of a capsule: negative inside it, positive outside. */
export function distanceToCapsule(capsule: Capsule, x: number, y: number) {
  const point = closestPointInCapsule(capsule, x, y);
  return hypot(x - point.x, y - point.y) - capsule.radius;
}

/** The distance to the edge of all the ground together. */
export function distanceToGround(ground: readonly Capsule[], x: number, y: number) {
  let closest = Infinity;
  for (const capsule of ground) {
    closest = Math.min(closest, distanceToCapsule(capsule, x, y));
  }
  return closest;
}
