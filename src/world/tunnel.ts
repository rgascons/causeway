/**
 * Tunnels: a stone arch sweeps over the train, and from there to the next one it is dark. All that
 * can be seen is what glows. The rules change little, but monsters drop from the ceiling instead
 * of climbing up at the edges.
 */
import type { Ride } from '../types/index.ts';
import { sounds } from '../core/sound.ts';
import { clamp } from '../core/utils.ts';
import { state } from '../game/state.ts';
import { showMessage } from '../ui/hud.ts';
import { TRAIN_HALF_LENGTH, TRAIN_SPEED } from './train.ts';

const SECONDS_IN_THE_DARK = 9;
/** How far ahead of the train the first arch starts. */
const START_DISTANCE = 1100;
/** It gets dark while the player crosses this distance around an arch. */
const DUSK_DISTANCE = 190;

export function startTunnel(ride: Ride) {
  ride.tunnel = {
    entryY: -START_DISTANCE,
    exitY: -START_DISTANCE - SECONDS_IN_THE_DARK * TRAIN_SPEED,
  };
  sounds.whistle();
  showMessage('Tunnel ahead!');
}

/** How dark it is around the player, from 0 to 1. */
export function tunnelDarkness({ tunnel }: Ride) {
  if (!tunnel) {
    return 0;
  }
  const { y } = state.hero;
  const hasEntered = clamp((tunnel.entryY - y) / DUSK_DISTANCE + 0.5, 0, 1);
  const hasNotLeft = clamp((y - tunnel.exitY) / DUSK_DISTANCE + 0.5, 0, 1);
  return Math.min(hasEntered, hasNotLeft);
}

export function isInTunnel(ride: Ride) {
  return tunnelDarkness(ride) > 0.5;
}

/** Moves both arches with everything else beside the track. */
export function moveTunnel(ride: Ride, step: number) {
  const { tunnel } = ride;
  if (!tunnel) {
    return;
  }
  tunnel.entryY += step;
  tunnel.exitY += step;
  if (tunnel.exitY > TRAIN_HALF_LENGTH + 500) {
    ride.tunnel = null;
  }
}

/** Ends a tunnel soon, or before it begins if the train has not reached it. */
export function shortenTunnel(ride: Ride) {
  const { tunnel } = ride;
  if (!tunnel) {
    return;
  }
  if (tunnel.entryY < -TRAIN_HALF_LENGTH) {
    ride.tunnel = null;
  } else {
    tunnel.exitY = Math.max(tunnel.exitY, -START_DISTANCE);
  }
}
