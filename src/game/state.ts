/**
 * The current run.
 *
 * Everything about it lives in one object, `state`. Any part of the game may read and change its
 * fields, but only `startRun` in run.ts replaces the object itself.
 */
import type {
  BoonId,
  Boss,
  BossFight,
  CurseId,
  HordeMixId,
  Position,
  RunState,
} from '../types/index.ts';
import { ACTS, mapIndexOf, stageName } from '../data/acts.ts';
import { BOSSES } from '../data/boss.ts';
import { TUNING } from '../tuning.ts';

export let state: RunState;

/** Replaces the whole run. Only for `startRun`. */
export function setState(newState: RunState) {
  state = newState;
}

/** The direction the player is pressing, in screen space. Zero when standing still. */
export const input: Position = { x: 0, y: 0 };

/** Whether the current map has this curse or boon. */
export function hasRouteEffect(id: CurseId | BoonId) {
  return state.route.curse === id || state.route.boon === id;
}

/** Whether this run is only for practice, and so earns and unlocks nothing. */
export function isPracticeRun() {
  return state.record.startedFrom !== 'start';
}

/** The act this run crosses. */
export function currentAct() {
  return ACTS[state.act - 1];
}

/** Every boss fight of the moment, won or not. At the end of the last train there are two. */
export function bossFights(): BossFight[] {
  const { bossFight } = state;
  if (!bossFight) {
    return [];
  }
  return bossFight.partner ? [bossFight, bossFight.partner] : [bossFight];
}

/** The numbers of the boss in a fight. */
export function bossOf({ id }: BossFight): Boss {
  return BOSSES[id];
}

/** The boss of the act this run crosses. */
export function currentBoss() {
  return BOSSES[currentAct().boss];
}

/** The ride while the player is on the train, and null at the end of the line or in other runs. */
export function rideOnTrain() {
  return state.ride && !state.map.arena ? state.ride : null;
}

/** Which monsters turn up where the player is. */
export function currentMonsters(): HordeMixId {
  return state.ride ? 'boarders' : currentAct().monsters;
}

/** What the player sees of where they are, such as "Map 4" or "Wave 2". */
export function currentStageName() {
  return state.ride ? `Wave ${state.stage + 1}` : stageName(currentAct(), state.stage);
}

/**
 * The current map, counting from 0 and leaving out the camp. On the train, how many maps its waves
 * so far are worth, which need not be a whole number.
 */
export function currentMapIndex() {
  if (state.ride) {
    return state.map?.arena ? TUNING.finaleProgress : TUNING.waveProgress(state.stage);
  }
  return mapIndexOf(currentAct(), state.stage);
}

/** How far into the act the player has come, in maps: 0 at the start, 4 at the end. */
export function runProgress() {
  return (state.ride ? 0 : state.bestProgress) + currentMapIndex();
}

/** What enemy damage is multiplied by at this point in the run. */
export function enemyDamageScale() {
  return TUNING.enemyDamageScale(runProgress() + currentAct().startProgress);
}

/** What enemy health is multiplied by at a given point in the act. */
export function healthScaleAt(progress: number) {
  const scale = TUNING.enemyHealthScale(progress + currentAct().startProgress);
  return scale * (hasRouteEffect('tough') ? 1.3 : 1);
}

/** What enemy health is multiplied by at this point in the run. */
export function enemyHealthScale() {
  return healthScaleAt(runProgress());
}

/** Adds one to a named count, or more if asked. */
export function addToTally(tally: Record<string, number>, name: string, amount = 1) {
  tally[name] = (tally[name] ?? 0) + amount;
}
