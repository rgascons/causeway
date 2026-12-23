/** The dodge: a short dash during which nothing can hurt the player. */
import type { Position } from '../types/index.ts';
import { sounds } from '../core/sound.ts';
import { hypot, ISO_SCALE_X, ISO_SCALE_Y } from '../core/utils.ts';
import { TUNING } from '../tuning.ts';
import { explode } from './combat.ts';
import { emitParticles } from './effects.ts';
import { hasRouteEffect, input, state } from './state.ts';

/** Presses shorter than this count as standing still. */
export const MIN_INPUT = 0.05;
/** A moment, so that those who follow the player are caught as well. */
const COLLAPSE_DELAY = 0.25;
const COLLAPSE_RADIUS = 125;
const COLLAPSE_COLOR = '#a98d70';

/** Turns a direction on the screen into one on the ground. The result is not of length 1. */
export function screenToGround(screen: Position): Position {
  return {
    x: (screen.x / ISO_SCALE_X + screen.y / ISO_SCALE_Y) / 2,
    y: (screen.y / ISO_SCALE_Y - screen.x / ISO_SCALE_X) / 2,
  };
}

function dodgeCooldown() {
  const curse = hasRouteEffect('heavy') ? 1.6 : 1;
  const boon = hasRouteEffect('light') ? 0.5 : 1;
  return TUNING.dodgeCooldown * curse * boon;
}

function startCooldown() {
  state.hero.dodgeCooldown = dodgeCooldown();
  state.hero.dodgeCooldownTotal = state.hero.dodgeCooldown;
}

/** The direction to dodge in: where the player is heading, or last headed. */
function dodgeDirection(): Position {
  const { hero } = state;
  if (hypot(input.x, input.y) >= MIN_INPUT) {
    return screenToGround(input);
  }
  return screenToGround({ x: hero.lastInputX ?? 1, y: hero.lastInputY ?? 0 });
}

/** Dodges if one is ready. Returns whether it did. */
export function startDodge() {
  const { hero } = state;
  const isBusy = state.dialogActions !== null || state.isOver || hero.dashSeconds > 0;
  if (isBusy || hero.dodgesReady < 1) {
    return false;
  }
  const direction = dodgeDirection();
  const length = hypot(direction.x, direction.y) || 1;
  hero.dashX = direction.x / length;
  hero.dashY = direction.y / length;
  hero.dashSeconds = TUNING.dodgeSeconds;
  hero.dodgesReady = Math.min(hero.dodgesReady, state.totals.maxDodges) - 1;
  if (hero.dodgeCooldown <= 0) {
    startCooldown();
  }
  hero.hasDodgedHit = false;
  hero.slowSeconds = 0;
  state.dodgeCount++;
  if (state.totals.collapsing) {
    collapseGround(hero.x, hero.y, state.totals.collapsing);
  }
  sounds.dash();
  return true;
}

/** Collapsing items: the ground caves in where the player just was. */
function collapseGround(x: number, y: number, damage: number) {
  state.delayedActions.push({
    secondsLeft: COLLAPSE_DELAY,
    run: () => {
      emitParticles(x, y, COLLAPSE_COLOR, 12);
      explode(x, y, COLLAPSE_RADIUS * state.totals.area, damage, COLLAPSE_COLOR, {
        isRaw: true,
        source: 'collapse',
        stunSeconds: 0.9,
      });
    },
  });
}

/** Brings used dodges back, one at a time. */
export function rechargeDodges(deltaSeconds: number) {
  const { hero } = state;
  const { maxDodges } = state.totals;
  if (hero.dodgesReady >= maxDodges) {
    hero.dodgesReady = maxDodges;
    hero.dodgeCooldown = 0;
    return;
  }
  hero.dodgeCooldown -= deltaSeconds;
  if (hero.dodgeCooldown > 0) {
    return;
  }
  hero.dodgesReady++;
  if (hero.dodgesReady < maxDodges) {
    startCooldown();
  } else {
    hero.dodgeCooldown = 0;
  }
}

/** Moves the player along while they are dodging, leaving fading copies behind. */
export function moveDodgingHero(deltaSeconds: number) {
  const { hero } = state;
  if (hero.dashSeconds <= 0) {
    return;
  }
  hero.dashSeconds -= deltaSeconds;
  hero.x += hero.dashX * TUNING.dodgeSpeed * deltaSeconds;
  hero.y += hero.dashY * TUNING.dodgeSpeed * deltaSeconds;
  state.effects.push({
    kind: 'ghost',
    x: hero.x,
    y: hero.y,
    secondsLeft: 0.22,
    totalSeconds: 0.22,
    isFacingLeft: hero.facing < 0,
  });
}
