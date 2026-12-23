/**
 * The current run.
 *
 * Everything about it lives in one object, `state`. Any part of the game may read and change its
 * fields, but only `startRun` in run.ts replaces the object itself.
 */
import type { BoonId, CurseId, Position, RunState } from '../types/index.ts';
import { mapIndexOf } from '../data/routes.ts';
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

/** The current map, counting from 0 and leaving out the camp. */
export function currentMapIndex() {
  return mapIndexOf(state.stage);
}

/** How far into the act the player has come, in maps: 0 at the start, 5 at the end. */
export function runProgress() {
  return state.bestProgress + currentMapIndex();
}

/** What enemy damage is multiplied by at this point in the run. */
export function enemyDamageScale() {
  return TUNING.enemyDamageScale(runProgress());
}

/** What enemy health is multiplied by at a given point in the act. */
export function healthScaleAt(progress: number) {
  return TUNING.enemyHealthScale(progress) * (hasRouteEffect('tough') ? 1.3 : 1);
}

/** What enemy health is multiplied by at this point in the run. */
export function enemyHealthScale() {
  return healthScaleAt(runProgress());
}

/** Adds one to a named count, or more if asked. */
export function addToTally(tally: Record<string, number>, name: string, amount = 1) {
  tally[name] = (tally[name] ?? 0) + amount;
}
