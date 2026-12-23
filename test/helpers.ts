/** Sets up a game without a page or a player, for tests. */
import '../tools/fake-browser.ts';
import type { TestContext } from 'node:test';
import type { Enemy, RunState, Upgrades } from '../src/types/index.ts';

// the game needs the fake page, so it can only be loaded after that
await import('../src/main.ts');
const { damageEnemy } = await import('../src/game/combat.ts');
const { enterStage, startRun } = await import('../src/game/run.ts');
const game = await import('../src/game/state.ts');
const { TICK_SECONDS, updateGame } = await import('../src/game/update.ts');
const { createEmptyBank, replaceBank } = await import('../src/save/bank.ts');

/** Runs an action while Math.random is replaced. */
function withRandom<T>(random: () => number, action: () => T): T {
  const originalRandom = Math.random;
  Math.random = random;
  try {
    return action();
  } finally {
    Math.random = originalRandom;
  }
}

/** A random number generator (Lehmer) that gives the same numbers for the same seed. */
function createRandom(seed: number) {
  const modulus = 2147483647;
  let state = seed * 7919;
  return () => {
    state = (state * 48271) % modulus;
    return state / modulus;
  };
}

/** Runs an action with luck that is always the same for the same seed. */
export function withSeed<T>(seed: number, action: () => T): T {
  return withRandom(createRandom(seed), action);
}

/** Runs an action while every random number comes out as the given one. */
export function withFixedRandom<T>(value: number, action: () => T): T {
  return withRandom(() => value, action);
}

/** Does something many times with the same luck on every test run, and collects the results. */
export function repeat<T>(times: number, action: () => T): T[] {
  return withSeed(1, () => Array.from({ length: times }, action));
}

interface NewRunOptions {
  act?: number;
  stage?: number;
  upgrades?: Upgrades;
  /** Evolutions are unlocked unless this is 0. */
  actsBeaten?: number;
}

/** A new run on a map without monsters, and with no dialogs in the way. */
export function startTestRun({
  act = 1,
  stage = 0,
  upgrades = {},
  actsBeaten = 1,
}: NewRunOptions = {}): RunState {
  replaceBank({ ...createEmptyBank(), upgrades, actsBeaten });
  startRun(undefined, act);
  if (stage > 0) {
    enterStage(stage, { tile: 'causeway' });
  }
  const { state } = game;
  state.dialogActions = null;
  state.startingPicks = 0;
  state.enemies = [];
  return state;
}

/** Lets time pass while the player cannot die and no dialog opens. */
export function passTime(seconds: number) {
  const { state } = game;
  const tickCount = Math.round(seconds / TICK_SECONDS);
  for (let tick = 0; tick < tickCount; tick++) {
    state.dialogActions = null;
    state.pendingLevelUps = 0;
    state.hero.health = state.totals.maxHealth;
    updateGame(TICK_SECONDS);
  }
}

/** Takes an exact amount of health, without bonuses or luck. */
export function hitExactly(enemy: Enemy, damage: number) {
  damageEnemy(enemy, damage, { isRaw: true, ignoresBonuses: true });
}

/** Kills an enemy no matter how much health it has. */
export function kill(enemy: Enemy) {
  hitExactly(enemy, enemy.health + 1);
}

/** Pretends that the page has this after its address, such as `?practice`, for one test. */
export function setAddress(context: TestContext, search: string) {
  Object.assign(globalThis, { location: { search } });
  context.after(() => Reflect.deleteProperty(globalThis, 'location'));
}
