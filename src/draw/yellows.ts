/** What belongs to Haulers and Twins besides their sprites: aims, hooks, chains and cords. */
import type { Cord, Enemy, Hook, Point } from '../types/index.ts';
import { context } from '../core/dom.ts';
import { hypot, TAU } from '../core/utils.ts';
import {
  BRACE_SECONDS,
  cordEnd,
  LASH_RADIUS,
  LASH_SECONDS,
  LASH_WIND_UP_SECONDS,
  PULL_SECONDS,
} from '../enemies/cord.ts';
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
/** With gold for the other one, the Twins look like a pair. */
export const DARK_TWIN_COLOR = '#5b4a63';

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

/** The marks of what the Twins are about to do with their cord. */
function drawCordWarning(cord: Cord) {
  const { owner, phase, secondsLeft, centerX, centerY, reach } = cord;
  const { twin } = owner;
  if (twin && phase === 'pull') {
    const width = 10 + 26 * (1 - secondsLeft / PULL_SECONDS);
    strokeLine(cordEnd(cord, 1), cordEnd(cord, -1), '#fff3e0cc', width + 9);
    strokeLine(cordEnd(cord, 1), cordEnd(cord, -1), '#5a0f0a', width);
    strokeLine(cordEnd(cord, 1), cordEnd(cord, -1), '#ff3b2a', width * 0.6);
  } else if (twin && phase === 'burn') {
    strokeLine([owner.x, owner.y], [twin.x, twin.y], '#ff5a1f66', 44);
  } else if (phase === 'brace' || phase === 'spin') {
    const fraction = phase === 'brace' ? 1 - secondsLeft / BRACE_SECONDS : 1;
    drawWarning(centerX, centerY, reach + 18, fraction);
  } else if (phase === 'windUp') {
    drawWarning(owner.x, owner.y, LASH_RADIUS, 1 - secondsLeft / LASH_WIND_UP_SECONDS);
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
    if (enemy.elite && enemy.isFurious) {
      drawDisc(enemy.x, enemy.y, enemy.radius + 24, `${FURY_COLOR}44`, FURY_COLOR, 5);
    }
    if (enemy.elite && enemy.cord?.owner === enemy) {
      drawCordWarning(enemy.cord);
    }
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

// ---------- the cord ----------

const HAND_HEIGHT = 30;
/** How far a loose cord sags, on screen. */
const SAG = 34;

function traceCord(from: Point, to: Point, sag: number) {
  context.beginPath();
  context.moveTo(...from);
  context.quadraticCurveTo((from[0] + to[0]) / 2, (from[1] + to[1]) / 2 + sag, ...to);
  context.stroke();
}

function strokeCord(from: Point, to: Point, sag: number, isBurning: boolean, now: number) {
  const layers: [color: string, width: number][] = isBurning
    ? [
        ['#e8431a99', 17 + Math.sin(now / 40) * 4],
        ['#ff9a2e', 8],
        ['#fff1c9', 3.5],
      ]
    : [
        ['#1b1210', 7],
        ['#b8743a', 3.5],
      ];
  for (const [color, width] of layers) {
    context.strokeStyle = color;
    context.lineWidth = width * zoom;
    traceCord(from, to, sag * zoom);
  }
}

/** The cord between the Twins, or what is left of it in the hand of the last one. */
function drawCord({ owner, phase, secondsLeft, turn }: Cord, now: number) {
  const { twin } = owner;
  const from = toScreen(owner.x, owner.y, HAND_HEIGHT);
  if (twin && !twin.isDead) {
    const isTight = phase !== 'slack' && phase !== 'pull';
    const isBurning = phase === 'burn' || phase === 'spin';
    const to = toScreen(twin.x, twin.y, HAND_HEIGHT);
    strokeCord(from, to, isTight ? 0 : SAG, isBurning, now);
    return;
  }
  if (phase === 'lash') {
    const angle = turn * (1 - secondsLeft / LASH_SECONDS) * TAU;
    const tip = toScreen(
      owner.x + Math.cos(angle) * LASH_RADIUS,
      owner.y + Math.sin(angle) * LASH_RADIUS,
      HAND_HEIGHT * 0.5,
    );
    strokeCord(from, tip, 0, true, now);
  } else {
    strokeCord(from, toScreen(owner.x + 26, owner.y + 26, 2), 12, phase === 'windUp', now);
  }
}

export function drawCords(now: number) {
  for (const enemy of state.enemies) {
    if (enemy.elite && enemy.cord?.owner === enemy) {
      drawCord(enemy.cord, now);
    }
  }
}
