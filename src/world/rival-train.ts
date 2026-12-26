/**
 * The second train. It catches up on the far side, full of monsters, and they leap across in
 * groups. Where each will land is marked. Once it is empty it falls back again.
 */
import type { Jumper, RivalCrew, RivalTrain, Ride } from '../types/index.ts';
import { sounds } from '../core/sound.ts';
import { clamp, hypot, randomBetween } from '../core/utils.ts';
import { damageHero } from '../game/combat.ts';
import { emitRing, shakeScreen } from '../game/effects.ts';
import { enemyDamageScale, state } from '../game/state.ts';
import { showMessage } from '../ui/hud.ts';
import { TRAIN_HALF_LENGTH } from './train.ts';

/** The middle of its wagons, and half their width. */
export const RIVAL_X = -375;
export const RIVAL_HALF_WIDTH = 115;
export const RIVAL_HALF_LENGTH = 520;
/** How far behind the train it appears, and disappears again. */
const FAR_BEHIND = 1900;
const ARRIVAL_SECONDS = 2.3;
const DEPARTURE_SECONDS = 2.2;
const SECONDS_BEFORE_FIRST_JUMP = 0.5;
const SECONDS_BETWEEN_JUMPS = 0.75;
const JUMP_SECONDS = 0.85;
/** They land this far around the player, at most. */
const LANDING_SPREAD_X = 70;
const LANDING_SPREAD_Y = 170;
const MAX_LANDING_X = 110;
const LANDING_RADIUS = 72;
const PACK_LANDING_RADIUS = 95;
const LANDING_DAMAGE = 9;

export function startRival(ride: Ride, crews: RivalCrew[]) {
  crews.forEach((crew, index) => {
    // spread over the whole length of its wagons
    crew.y = ((index + 0.5) / crews.length - 0.5) * (RIVAL_HALF_LENGTH * 2 - 160);
  });
  ride.rival = { phase: 'arriving', secondsLeft: ARRIVAL_SECONDS, y: FAR_BEHIND, crews };
  sounds.whistle();
  showMessage('Another train!', 'And it is not empty');
}

/** Moves the second train, and everyone who is in the air between both. */
export function updateRival(ride: Ride, deltaSeconds: number) {
  updateJumpers(ride, deltaSeconds);
  const { rival } = ride;
  if (!rival) {
    return;
  }
  rival.secondsLeft -= deltaSeconds;
  switch (rival.phase) {
    case 'arriving': {
      const share = Math.max(0, rival.secondsLeft / ARRIVAL_SECONDS);
      rival.y = FAR_BEHIND * share ** 2;
      if (share === 0) {
        rival.phase = 'beside';
        rival.secondsLeft = SECONDS_BEFORE_FIRST_JUMP;
      }
      break;
    }
    case 'beside':
      if (rival.secondsLeft <= 0) {
        sendNextCrew(ride, rival);
      }
      break;
    case 'leaving': {
      const share = 1 - Math.max(0, rival.secondsLeft / DEPARTURE_SECONDS);
      rival.y = FAR_BEHIND * share ** 2;
      if (share === 1) {
        ride.rival = null;
      }
      break;
    }
  }
}

function sendNextCrew(ride: Ride, rival: RivalTrain) {
  const crew = rival.crews.shift();
  if (!crew) {
    rival.phase = 'leaving';
    rival.secondsLeft = DEPARTURE_SECONDS;
    return;
  }
  rival.secondsLeft = SECONDS_BETWEEN_JUMPS;
  const { hero } = state;
  const reach = TRAIN_HALF_LENGTH - 90;
  const x = hero.x + randomBetween(-LANDING_SPREAD_X, LANDING_SPREAD_X);
  const y = hero.y + randomBetween(-LANDING_SPREAD_Y, LANDING_SPREAD_Y);
  ride.jumpers.push({
    crew,
    fromX: RIVAL_X,
    fromY: rival.y + crew.y,
    x: clamp(x, -MAX_LANDING_X, MAX_LANDING_X),
    y: clamp(y, -reach, reach),
    radius: crew.isPack ? PACK_LANDING_RADIUS : LANDING_RADIUS,
    secondsLeft: JUMP_SECONDS,
    totalSeconds: JUMP_SECONDS,
  });
  sounds.crouch();
}

function updateJumpers(ride: Ride, deltaSeconds: number) {
  for (const jumper of ride.jumpers) {
    jumper.secondsLeft -= deltaSeconds;
    if (jumper.secondsLeft <= 0) {
      land(jumper);
    }
    if (state.isOver) {
      return;
    }
  }
  ride.jumpers = ride.jumpers.filter(({ secondsLeft }) => secondsLeft > 0);
}

function land({ crew, x, y, radius }: Jumper) {
  const { hero } = state;
  emitRing(x, y, radius, 0.25, '#fff3e0', true);
  sounds.slam();
  shakeScreen(3);
  crew.appear(x, y);
  if (hypot(hero.x - x, hero.y - y) < radius + 8) {
    damageHero(LANDING_DAMAGE * enemyDamageScale(), 'boarding leap');
  }
}
