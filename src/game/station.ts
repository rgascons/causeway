/**
 * The stations of the last train. It brakes beside a platform once a wave is over, the player picks
 * the next stretch of the ride, and it sets off again.
 */
import type { Ride, StretchId } from '../types/index.ts';
import { sounds } from '../core/sound.ts';
import { STATION_NAMES, STRETCHES, WAVES } from '../data/waves.ts';
import { logEvent } from '../save/log.ts';
import { openStationChoice } from '../ui/station.ts';
import { TRAIN_SPEED } from '../world/train.ts';
import { arriveAtSummit } from './finale.ts';
import { healWithText } from './healing.ts';
import { state } from './state.ts';

const BRAKING_DISTANCE = 1150;
/** It never gets slower than this while it brakes, or it would not arrive. */
const LOWEST_SPEED = 0.07;
const SECONDS_TO_FULL_SPEED = 2.4;
/** Far enough behind to be out of sight. */
const GONE_DISTANCE = 1500;

/** A platform comes into sight, and the train begins to brake. */
export function approachStation(ride: Ride) {
  const earlierStops = WAVES.slice(0, state.stage).filter(({ endsAtStation }) => endsAtStation);
  const name = STATION_NAMES[earlierStops.length];
  ride.station = { phase: 'braking', name, y: -BRAKING_DISTANCE };
  sounds.brakes();
}

/** Whether the train stands still, or is about to. The next wave has to wait. */
export function isStopping({ station }: Ride) {
  return station !== null && station.phase !== 'departing';
}

/** Brakes, waits for the choice, and picks up speed again. */
export function updateStation(ride: Ride, deltaSeconds: number) {
  const { station } = ride;
  if (!station) {
    ride.speedShare = 1;
    return;
  }
  if (station.phase === 'braking') {
    ride.speedShare = Math.max(LOWEST_SPEED, Math.sqrt(-station.y / BRAKING_DISTANCE));
  } else if (station.phase === 'departing') {
    ride.speedShare = Math.min(1, ride.speedShare + deltaSeconds / SECONDS_TO_FULL_SPEED);
  }
  station.y += TRAIN_SPEED * ride.speedShare * deltaSeconds;
  if (station.phase === 'braking' && station.y >= -1) {
    station.y = 0;
    station.phase = 'waiting';
    ride.speedShare = 0;
  }
  if (station.y > GONE_DISTANCE) {
    ride.station = null;
  }
  if (station.phase === 'waiting' && !ride.magnet) {
    if (WAVES[state.stage].isFinale) {
      arriveAtSummit(ride);
    } else {
      openStationChoice((stretch) => chooseStretch(ride, stretch));
    }
  }
}

function chooseStretch(ride: Ride, stretch: StretchId) {
  const { healShare } = STRETCHES[stretch];
  ride.stretch = stretch;
  ride.station!.phase = 'departing';
  logEvent('stretch', { picked: stretch, health: Math.round(state.hero.health) });
  if (healShare > 0) {
    healWithText(state.totals.maxHealth * healShare, 'station');
  }
  sounds.whistle();
}
