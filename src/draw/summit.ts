/** What only the end of the line has: rails on the turntable, the train at its edge, and snow. */
import type { Ride } from '../types/index.ts';
import { context } from '../core/dom.ts';
import { state } from '../game/state.ts';
import { SUMMIT_RADIUS } from '../world/summit.ts';
import { drawDisc, strokeLine } from './shapes.ts';
import { drawEngine } from './train.ts';
import { toScreen, viewHeight, viewWidth, zoom } from './view.ts';

const FLAKES = 110;

/** Whether the player is at the end of the line. */
export function isAtSummit() {
  return state.route.tile === 'summit';
}

/** The two rails that the engine turns on, and the pivot in the middle. */
export function drawTurntable() {
  const half = SUMMIT_RADIUS - 30;
  for (const x of [-95, 95]) {
    strokeLine([x, -half], [x, half], '#5d6b7e', 17);
    strokeLine([x, -half], [x, half], '#dfe6ee', 6);
  }
  drawDisc(0, 0, 62, '#7c8a9e', '#5d6b7e', 9);
  drawDisc(0, 0, 24, '#c9973f', '#7a5a24', 5);
}

/** The engine has stopped right at the edge, and still steams. */
export function drawParkedEngine(now: number, ride: Ride) {
  drawEngine(now, ride, {
    x: 0,
    y: 0,
    halfLength: SUMMIT_RADIUS - 5,
    cabinColor: '#7d352c',
  });
}

/** Snow falls over everything. It moves with the ground, so that walking feels right. */
export function drawSnow(now: number) {
  const [originX, originY] = toScreen(0, 0);
  context.fillStyle = '#ffffff';
  for (let flake = 0; flake < FLAKES; flake++) {
    const depth = 0.6 + ((flake * 37) % 50) / 100;
    const drift = Math.sin(now / 900 + flake) * 14;
    const x = (flake * 197.3 + drift + originX * depth + now * 0.03 * depth) % viewWidth;
    const y = (flake * 131.7 + originY * depth + now * 0.09 * depth) % viewHeight;
    context.globalAlpha = 0.35 + depth * 0.4;
    const size = 2.6 * depth * zoom * 1.4;
    context.fillRect((x + viewWidth) % viewWidth, (y + viewHeight) % viewHeight, size, size);
  }
  context.globalAlpha = 1;
}
