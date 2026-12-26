/**
 * The last wagon catches fire. The flames spread until its coupling breaks. Then it falls behind,
 * with everyone who is still on it, and the rest of the ride has less floor.
 */
import type { Ride } from '../types/index.ts';
import { sounds } from '../core/sound.ts';
import { randomBetween } from '../core/utils.ts';
import { damageHero } from '../game/combat.ts';
import { emitParticles, emitRing, shakeScreen } from '../game/effects.ts';
import { enemyDamageScale, state } from '../game/state.ts';
import { showMessage } from '../ui/hud.ts';
import { layGrid } from './map.ts';
import { keepOnGround, updatePathfinding } from './paths.ts';
import { TRAIN_HALF_WIDTH, trainRear, WAGON_LENGTH, wagonGround } from './train.ts';

const FIRE_SECONDS = 11;
/** The coupling glows for the last part of that. */
export const BREAKING_SECONDS = 3;
const SECONDS_BETWEEN_FLAMES = 0.3;
const FLAME_RADIUS: [min: number, max: number] = [28, 42];
const LEFT_BEHIND_DAMAGE = 12;
/** How far from the new end of the train everyone is put who has to leap. */
const LEAP_MARGIN = 45;
/** How fast it falls behind, and when it is out of sight. */
const FALL_BACK_ACCELERATION = 420;
const GONE_DISTANCE = 1700;

export function startWagonFire(ride: Ride) {
  ride.wagonFire = { secondsLeft: FIRE_SECONDS, flameCooldown: 0 };
  sounds.burning();
  showMessage('The last wagon is on fire!');
}

export function updateWagonFire(ride: Ride, deltaSeconds: number) {
  updateLooseWagon(ride, deltaSeconds);
  const { wagonFire } = ride;
  if (!wagonFire) {
    return;
  }
  const wasHolding = wagonFire.secondsLeft > BREAKING_SECONDS;
  wagonFire.secondsLeft -= deltaSeconds;
  if (wasHolding && wagonFire.secondsLeft <= BREAKING_SECONDS) {
    sounds.brakes();
    showMessage('The coupling is breaking!');
  }
  wagonFire.flameCooldown -= deltaSeconds;
  if (wagonFire.flameCooldown <= 0) {
    wagonFire.flameCooldown = SECONDS_BETWEEN_FLAMES;
    spreadFlames(ride, wagonFire.secondsLeft);
  }
  if (wagonFire.secondsLeft <= 0) {
    detachWagon(ride, LEFT_BEHIND_DAMAGE);
  }
}

/** Every flame burns until the wagon is gone, so there is less and less room on it. */
function spreadFlames(ride: Ride, secondsLeft: number) {
  const rear = trainRear(ride);
  state.firePatches.push({
    x: randomBetween(-1, 1) * (TRAIN_HALF_WIDTH - 30),
    y: rear - randomBetween(30, WAGON_LENGTH - 20),
    radius: randomBetween(...FLAME_RADIUS),
    secondsLeft: secondsLeft + 0.1,
    isFriendly: false,
  });
  sounds.burning();
}

/** Ends a fire at once, because the wave is over. Nobody gets hurt by that. */
export function endWagonFire(ride: Ride) {
  if (ride.wagonFire) {
    detachWagon(ride, 0);
  }
}

/** Elites and the player leap to the next wagon at the last moment. Others are carried off. */
function detachWagon(ride: Ride, damage: number) {
  const { map, hero, enemies, drops } = state;
  const lostGround = wagonGround(ride.wagonCount - 1);
  ride.wagonFire = null;
  ride.wagonCount--;
  ride.looseWagon = { distance: 0, speed: 60 };
  map.ground = map.ground.filter((capsule) => !lostGround.includes(capsule));
  layGrid(map);

  const rear = trainRear(ride);
  state.firePatches = state.firePatches.filter(({ y, isFriendly }) => isFriendly || y < rear);
  for (const enemy of enemies) {
    if (enemy.y > rear && !enemy.elite) {
      enemy.isDead = true;
    }
  }
  state.enemies = enemies.filter(({ isDead }) => !isDead);
  for (const body of [hero, ...state.enemies]) {
    body.lastGround = undefined;
    if (body.y > rear) {
      body.y = rear - LEAP_MARGIN;
      keepOnGround(body, 20);
      emitRing(body.x, body.y, 60, 0.3, '#fff3e0');
      if (body === hero && damage > 0) {
        damageHero(damage * enemyDamageScale(), 'left behind');
      }
    }
  }
  for (const drop of drops) {
    drop.lastGround = undefined;
    drop.isPulled ||= drop.y > rear;
  }
  updatePathfinding();
  emitParticles(0, rear + 10, '#ff8a2e', 24);
  shakeScreen(12);
  sounds.gate();
}

function updateLooseWagon(ride: Ride, deltaSeconds: number) {
  const { looseWagon } = ride;
  if (!looseWagon) {
    return;
  }
  looseWagon.speed += FALL_BACK_ACCELERATION * deltaSeconds;
  looseWagon.distance += looseWagon.speed * deltaSeconds;
  if (looseWagon.distance > GONE_DISTANCE) {
    ride.looseWagon = null;
  }
}
