/** The last wave of the ride is no wave: both bosses wait where the train line ends. */
import type { Ride } from '../types/index.ts';
import { sounds } from '../core/sound.ts';
import { camera } from '../draw/view.ts';
import { isBossFightActive, startDoubleBossFight } from '../enemies/boss.ts';
import { openFinaleDialog } from '../ui/station.ts';
import { updatePathfinding } from '../world/paths.ts';
import { createSummitMap, SUMMIT_RADIUS } from '../world/summit.ts';
import { state } from './state.ts';

/** Once the train has stopped at the end of the line, the player steps off. */
export function arriveAtSummit(ride: Ride) {
  openFinaleDialog(() => enterSummit(ride));
}

function enterSummit(ride: Ride) {
  state.route = { tile: 'summit' };
  state.map = createSummitMap();
  Object.assign(state, {
    enemies: [],
    shots: [],
    orbs: [],
    drops: [],
    effects: [],
    firePatches: [],
    telegraphs: [],
    delayedActions: [],
    kegs: [],
    pickaxes: [],
    wisps: [],
  });
  const { hero } = state;
  hero.x = SUMMIT_RADIUS * 0.4;
  hero.y = SUMMIT_RADIUS * 0.4;
  hero.lastGround = undefined;
  hero.previousX = hero.x;
  hero.previousY = hero.y;
  camera.x = hero.x;
  camera.y = hero.y;
  ride.station = null;
  ride.speedShare = 0;
  ride.isWaveRunning = true;
  ride.monstersLeft = 0;
  updatePathfinding();
  sounds.gate();
  startDoubleBossFight();
}

/** Whether the player stands at the end of the line, and both bosses have fallen. */
export function isFinaleWon() {
  return state.bossFight !== null && !isBossFightActive();
}
