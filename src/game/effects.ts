/** Everything that only looks nice: rings, sparks, floating numbers and screen shake. */
import { getElement } from '../core/dom.ts';
import { random, randomBetween, TAU } from '../core/utils.ts';
import { state } from './state.ts';

const PARTICLE_GRAVITY = 420;
const SHAKE_FADE_PER_SECOND = 30;
const MAX_EFFECTS = 260;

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
