/** What every part of the bot uses to move and to judge distances. */
import type { Position } from '../../src/types/index.ts';
import { input, state } from '../../src/game/state.ts';

/** Presses the direction that moves the player this way on the ground. */
export function steer(x: number, y: number) {
  input.x = (x - y) * 0.7071;
  input.y = (x + y) * 0.35355;
}

/** How far something is from the player. */
export function distanceToHero({ x, y }: Position) {
  return Math.hypot(x - state.hero.x, y - state.hero.y);
}

/** The difference between two directions, from 0 to pi. */
export function angleBetween(first: number, second: number) {
  const difference = first - second;
  return Math.abs(Math.atan2(Math.sin(difference), Math.cos(difference)));
}
