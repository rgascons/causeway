/**
 * The reward for clearing a wave: for a moment the player is a magnet, and everything that lies on
 * the train flies to them in one long stream. Nothing can hurt them and no menu opens until the
 * last of it has arrived.
 */
import type { Drop, Magnet, Ride } from '../types/index.ts';
import { sounds } from '../core/sound.ts';
import { hypot } from '../core/utils.ts';
import { emitParticles, emitRing, shakeScreen } from './effects.ts';
import { collectDrop } from './loot.ts';
import { state } from './state.ts';

/** Seconds between the first drop that takes off, the nearest, and the last. */
const TAKE_OFF_SECONDS = 0.8;
/** Whatever has not arrived after this long is collected anyway. */
const MAX_SECONDS = 2.2;
/** A breath after the last drop, before the next menu. */
const REST_SECONDS = 0.35;
const START_SPEED = 220;
const ACCELERATION = 2500;
/** How far off the straight way they fly, in radians. This makes them spiral in. */
const SWIRL = 0.85;
const SWIRL_DISTANCE = 260;
const LIFT_HEIGHT = 26;
const LIFT_SECONDS = 0.18;
const CATCH_DISTANCE = 22;
export const MAGNET_COLOR = '#9bf0b8';

/** Turns the player into a magnet. Without anything to collect it is over at once. */
export function startMagnet(ride: Ride) {
  const { hero, drops } = state;
  const distanceOf = ({ x, y }: Drop) => hypot(x - hero.x, y - hero.y);
  const nearestFirst = [...drops].sort((first, second) => distanceOf(first) - distanceOf(second));
  nearestFirst.forEach((drop, index) => {
    drop.takeOffSeconds = (index / nearestFirst.length) * TAKE_OFF_SECONDS;
  });
  ride.magnet = {
    age: 0,
    dropCount: drops.length,
    restSeconds: drops.length > 0 ? REST_SECONDS : 0,
  };
  // whatever the wave left behind should not spoil the moment
  state.orbs = [];
  state.telegraphs = [];
  state.firePatches = state.firePatches.filter(({ isFriendly }) => isFriendly);
  if (drops.length > 0) {
    sounds.magnet();
  }
}

/** The share of everything that has already arrived, from 0 to 1. */
export function magnetProgress({ dropCount }: Magnet) {
  return dropCount > 0 ? 1 - state.drops.length / dropCount : 1;
}

/** Lets everything fly to the player. Returns whether it is over. */
export function updateMagnet(magnet: Magnet, deltaSeconds: number) {
  magnet.age += deltaSeconds;
  if (state.drops.length === 0) {
    magnet.restSeconds -= deltaSeconds;
    return magnet.restSeconds <= 0;
  }
  const pitch = 1 + magnetProgress(magnet);
  for (const drop of state.drops) {
    if (magnet.age > MAX_SECONDS || flyToHero(drop, magnet.age, deltaSeconds)) {
      drop.isCollected = true;
      collectDrop(drop, pitch);
    }
  }
  state.drops = state.drops.filter(({ isCollected }) => !isCollected);
  if (state.drops.length === 0) {
    finishWithBurst();
  }
  return false;
}

/** Moves one drop. Returns whether it has arrived. */
function flyToHero(drop: Drop, magnetAge: number, deltaSeconds: number) {
  const flightSeconds = magnetAge - (drop.takeOffSeconds ?? 0);
  if (flightSeconds <= 0) {
    return false;
  }
  const { hero } = state;
  drop.height = Math.min(1, flightSeconds / LIFT_SECONDS) * LIFT_HEIGHT;
  const dx = hero.x - drop.x;
  const dy = hero.y - drop.y;
  const distance = hypot(dx, dy) || 1;
  const speed = START_SPEED + ACCELERATION * flightSeconds;
  if (distance < CATCH_DISTANCE + speed * deltaSeconds) {
    return true;
  }
  const angle = Math.atan2(dy, dx) + SWIRL * Math.min(1, distance / SWIRL_DISTANCE);
  drop.velocityX = Math.cos(angle) * speed;
  drop.velocityY = Math.sin(angle) * speed;
  drop.x += drop.velocityX * deltaSeconds;
  drop.y += drop.velocityY * deltaSeconds;
  return false;
}

function finishWithBurst() {
  const { x, y } = state.hero;
  emitRing(x, y, 190, 0.45, MAGNET_COLOR, true);
  emitParticles(x, y, MAGNET_COLOR, 18);
  emitParticles(x, y, '#ffd23f', 10);
  shakeScreen(5);
  sounds.evolve();
}
