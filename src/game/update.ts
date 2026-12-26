/**
 * One tick of the game. This is the best place to start reading: it runs 60 times a second and
 * calls everything else, in an order that matters.
 */
import { updateBoss } from '../enemies/boss.ts';
import { updateDirector } from '../enemies/director.ts';
import { updateEnemies } from '../enemies/enemies.ts';
import { updateHordeSpawns } from '../enemies/horde.ts';
import { recordSample } from '../save/log.ts';
import { openItemChoice } from '../ui/item-choice.ts';
import { openBonusPick, openLevelUp, openStartingPick } from '../ui/levelup.ts';
import { updateCamp } from '../world/camp.ts';
import { updateGoals } from '../world/goals.ts';
import { updateFirePatches, updateTelegraphs } from '../world/hazards.ts';
import { updateStreams } from '../world/streams.ts';
import { updateHero } from './hero.ts';
import { updateDrops } from './loot.ts';
import { updatePowers } from './powers.ts';
import { updateOrbs, updateShots } from './projectiles.ts';
import { updateRide } from './ride.ts';
import { state } from './state.ts';

/** Seconds of game time in one tick. */
export const TICK_SECONDS = 1 / 60;

/** Every stage of a tick on a map. Any of them may end the run, and then the rest is skipped. */
const MAP_UPDATES: ((deltaSeconds: number) => void)[] = [
  updateHordeSpawns,
  updateDirector,
  updatePowers,
  updateBoss,
  runDelayedActions,
  updateEnemies,
  updateTelegraphs,
  updateShots,
  updateOrbs,
  updateFirePatches,
  updateStreams,
  updateDrops,
  updateGoals,
];

/** The same on the train, which has no zones, gates or roaming packs, but waves. */
const RIDE_UPDATES: typeof MAP_UPDATES = [
  updatePowers,
  runDelayedActions,
  updateEnemies,
  updateTelegraphs,
  updateShots,
  updateOrbs,
  updateFirePatches,
  updateDrops,
  updateRide,
  updateBoss, // only at the end of the line
];

/** Opens the next choice that is waiting for the player. Returns whether there was one. */
function openPendingChoice() {
  if (state.ride?.magnet) {
    return false; // let them enjoy the moment first
  }
  if (state.startingPicks > 0) {
    state.startingPicks--;
    openStartingPick();
    return true;
  }
  if (state.bonusPicks > 0) {
    state.bonusPicks--;
    openBonusPick();
    return true;
  }
  if (state.pendingLevelUps > 0) {
    openLevelUp();
    return true;
  }
  const item = state.pendingItems.shift();
  if (item) {
    openItemChoice(item);
    return true;
  }
  return false;
}

/** Does what was set to happen a moment from now, such as a bell landing. */
function runDelayedActions(deltaSeconds: number) {
  for (const action of state.delayedActions) {
    action.secondsLeft -= deltaSeconds;
  }
  const dueActions = state.delayedActions.filter((action) => action.secondsLeft <= 0);
  state.delayedActions = state.delayedActions.filter((action) => action.secondsLeft > 0);
  for (const action of dueActions) {
    action.run();
  }
}

/** Moves the game one tick ahead. Does nothing while a dialog is open or after the run. */
export function updateGame(deltaSeconds: number) {
  if (state.isOver || state.dialogActions || openPendingChoice()) {
    return;
  }
  state.time += deltaSeconds;
  recordSample(deltaSeconds);
  updateHero(deltaSeconds);
  if (state.map.isCamp) {
    updateCamp();
    return;
  }
  for (const update of state.ride ? RIDE_UPDATES : MAP_UPDATES) {
    update(deltaSeconds);
    if (state.isOver) {
      return;
    }
  }
}
