/** Everything that only looks nice: rings, sparks, floating numbers and screen shake. */
import { getElement } from '../core/dom.ts';
import { random, randomBetween, TAU } from '../core/utils.ts';
import { state } from './state.ts';

const PARTICLE_GRAVITY = 420;
const SHAKE_FADE_PER_SECOND = 30;
const MAX_EFFECTS = 260;
/** How fast the game runs in slow motion, compared to normal. */
const SLOW_MOTION_SPEED = 0.2;
/** How long the slow motion of a second wind lasts. */
export const SECOND_WIND_SECONDS = 1.1;

/** Throws a handful of small squares into the air. */
export function emitParticles(x: number, y: number, color: string, count: number) {
  if (state.effects.length > MAX_EFFECTS) {
    return;
  }
  for (let index = 0; index < count; index++) {
    const angle = random() * TAU;
    const speed = randomBetween(40, 170);
    state.effects.push({
      kind: 'particle',
      x,
      y,
      height: randomBetween(8, 26),
      velocityX: Math.cos(angle) * speed,
      velocityY: Math.sin(angle) * speed,
      velocityZ: randomBetween(40, 150),
      secondsLeft: 0.5,
      color,
    });
  }
}

/** Shows a ring on the ground that spreads out to the given radius as it fades. */
export function emitRing(
  x: number,
  y: number,
  radius: number,
  seconds: number,
  color: string,
  isFilled = false,
) {
  state.effects.push({
    kind: 'ring',
    x,
    y,
    radius,
    secondsLeft: seconds,
    totalSeconds: seconds,
    color,
    isFilled,
  });
}

/** Shakes the screen, unless it is already shaking harder. */
export function shakeScreen(strength: number) {
  state.screenShake = Math.max(state.screenShake, strength);
}

/**
 * Turns the time that has really passed into time for the game, which is less in slow motion. The
 * game itself never knows: it only gets fewer of its ticks.
 */
export function toGameSeconds(realSeconds: number) {
  if (state.slowMotionSeconds <= 0 || state.dialogActions) {
    return realSeconds;
  }
  state.slowMotionSeconds -= realSeconds;
  return realSeconds * SLOW_MOTION_SPEED;
}

/** Slows everything down for a moment and bathes it in gold: the player just came back. */
export function celebrateSecondWind(x: number, y: number) {
  state.slowMotionSeconds = SECOND_WIND_SECONDS;
  shakeScreen(14);
  for (const [index, radius] of [140, 240, 340].entries()) {
    emitRing(x, y, radius, 0.35 + index * 0.1, '#ffd23f', index === 0);
  }
  for (const color of ['#ffd23f', '#fff6d8', '#ffb04a']) {
    emitParticles(x, y, color, 24);
  }
}

/** Moves the effects along. Runs once per frame, and stands still while a dialog is open. */
export function updateEffects(deltaSeconds: number) {
  if (!state.dialogActions || state.isOver) {
    updateParticles(deltaSeconds);
    for (const floatingText of state.floatingTexts) {
      floatingText.secondsLeft -= deltaSeconds;
    }
    state.floatingTexts = state.floatingTexts.filter((text) => text.secondsLeft > 0);
    state.screenShake = Math.max(0, state.screenShake - deltaSeconds * SHAKE_FADE_PER_SECOND);
  }
  hideExpiredMessage(deltaSeconds);
}

function updateParticles(deltaSeconds: number) {
  for (const effect of state.effects) {
    effect.secondsLeft -= deltaSeconds;
    if (effect.kind === 'particle') {
      effect.x += effect.velocityX * deltaSeconds;
      effect.y += effect.velocityY * deltaSeconds;
      effect.height = Math.max(0, effect.height + effect.velocityZ * deltaSeconds);
      effect.velocityZ -= PARTICLE_GRAVITY * deltaSeconds;
    }
  }
  state.effects = state.effects.filter((effect) => effect.secondsLeft > 0);
}

function hideExpiredMessage(deltaSeconds: number) {
  if (state.messageSeconds <= 0) {
    return;
  }
  state.messageSeconds -= deltaSeconds;
  if (state.messageSeconds <= 0) {
    getElement('#message').style.opacity = '0';
  }
}
