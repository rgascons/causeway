/** What belongs to Haulers and Twins besides their sprites: aims, hooks, chains and bonds. */
import type { Enemy, Hook, Point } from '../types/index.ts';
import { context } from '../core/dom.ts';
import { hypot } from '../core/utils.ts';
import {
  HOOK_AIM_SECONDS,
  HOOK_LOCK_SECONDS,
  HOOK_RANGE,
  SWING_RADIUS,
  SWING_SECONDS,
} from '../enemies/hauler.ts';
import { FURY_COLOR } from '../enemies/twins.ts';
import { state } from '../game/state.ts';
import { drawWarning } from './ground.ts';
import { drawDisc, strokeLine } from './shapes.ts';
import { toScreen, zoom } from './view.ts';

const AIM_HALF_WIDTH = 24;
/** Height of the winch on his back, and of the hook in flight. */
const WINCH_HEIGHT = 58;
const HOOK_HEIGHT = 20;
/** In map units. */
const LINK_LENGTH = 15;

// ---------- on the ground ----------

/** The lane the hook is about to fly along. It fills up until he throws, and lights up once fixed. */
function drawAim(enemy: Enemy, { directionX, directionY, secondsLeft }: Hook) {
  const at = (distance: number): Point => [
    enemy.x + directionX * distance,
    enemy.y + directionY * distance,
  ];
  const fraction = 1 - secondsLeft / HOOK_AIM_SECONDS;
  const isLocked = secondsLeft <= HOOK_LOCK_SECONDS;
  strokeLine(
    at(30),
    at(HOOK_RANGE),
    isLocked ? '#fff3e0' : '#fff3e055',
    AIM_HALF_WIDTH * 2 + (isLocked ? 11 : 6),
  );
  strokeLine(at(30), at(HOOK_RANGE), '#5a0f0a', AIM_HALF_WIDTH * 2);
  strokeLine(at(30), at(30 + (HOOK_RANGE - 30) * fraction), '#ff3b2a', AIM_HALF_WIDTH * 2 - 6);
}

/** A line between the Twins, so that nobody takes them for two separate elites. */
function drawBond(enemy: Enemy) {
  if (!enemy.elite || !enemy.twin) {
    return;
  }
  if (enemy.isFurious) {
    drawDisc(enemy.x, enemy.y, enemy.radius + 24, `${FURY_COLOR}44`, FURY_COLOR, 5);
  } else if (!enemy.twin.isDead && enemy.x <= enemy.twin.x) {
    context.setLineDash?.([14, 22]);
    strokeLine([enemy.x, enemy.y], [enemy.twin.x, enemy.twin.y], '#ffd23f88', 5);
    context.setLineDash?.([]);
  }
}

/** The warnings of yellow elites that are not leaps. */
export function drawYellowWarnings() {
  for (const enemy of state.enemies) {
    const { hook } = enemy;
    if (hook?.phase === 'aim') {
      context.globalAlpha = 0.6;
      drawAim(enemy, hook);
      context.globalAlpha = 1;
    } else if (hook?.phase === 'swing') {
      drawWarning(enemy.x, enemy.y, SWING_RADIUS, 1 - hook.secondsLeft / SWING_SECONDS);
    }
    drawBond(enemy);
  }
}

// ---------- in the air ----------

function drawHookHead([x, y]: Point, angle: number) {
  context.save();
  context.translate(x, y);
  context.scale(zoom, zoom);
  context.rotate(angle);
  for (const [color, width] of [
    ['#1b1f26', 10],
    ['#e4ecf5', 5.5],
  ] as const) {
    context.strokeStyle = color;
    context.lineWidth = width;
    context.beginPath();
    context.moveTo(-12, 0);
    context.lineTo(8, 0);
    context.moveTo(-2, -15);
    context.quadraticCurveTo(20, -13, 12, 0);
    context.quadraticCurveTo(20, 13, -2, 15);
    context.stroke();
  }
  context.restore();
}

/** Links that lie flat and on edge by turns. */
function drawChain(from: Point, to: Point) {
  const length = hypot(to[0] - from[0], to[1] - from[1]) || 1;
  const count = Math.floor(length / (LINK_LENGTH * zoom));
  const at = (fraction: number): Point => [
    from[0] + (to[0] - from[0]) * fraction,
    from[1] + (to[1] - from[1]) * fraction,
  ];
  strokeLine(from, to, '#1b1f26', 7 * zoom);
  for (let link = 0; link < count; link++) {
    const isFlat = link % 2 === 0;
    const start = at((link + 0.15) / count);
    const end = at((link + 0.85) / count);
    strokeLine(start, end, isFlat ? '#c3ccd8' : '#7d8794', (isFlat ? 5 : 3) * zoom);
  }
}

/** Every hook that is not in its owner's hands. */
export function drawHooks() {
  for (const enemy of state.enemies) {
    const { hook } = enemy;
    if (!hook || hook.phase === 'aim' || hook.phase === 'swing') {
      continue;
    }
    const winch = toScreen(enemy.x, enemy.y, WINCH_HEIGHT);
    const head = toScreen(hook.x, hook.y, hook.phase === 'stuck' ? 6 : HOOK_HEIGHT);
    drawChain(winch, head);
    drawHookHead(head, Math.atan2(head[1] - winch[1], head[0] - winch[0]));
  }
}
