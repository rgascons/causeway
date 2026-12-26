/** The yellow elites that do more than leap: the Hauler and the Twins. */
import { hitExactly, kill, repeat, startTestRun } from './helpers.ts';
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { pickYellowModifiers } from '../src/data/modifiers.ts';
import { WAVES } from '../src/data/waves.ts';
import { distanceToCord } from '../src/enemies/cord.ts';
import { HORDE_MIXES } from '../src/enemies/horde-mixes.ts';
import { spawnEnemy, spawnPack } from '../src/enemies/spawn.ts';
import { startDodge } from '../src/game/dodge.ts';
import { startRide } from '../src/game/ride.ts';
import { enterStage } from '../src/game/run.ts';
import * as game from '../src/game/state.ts';
import { TICK_SECONDS, updateGame } from '../src/game/update.ts';
import type { EliteEnemy, RunState, YellowKind } from '../src/types/index.ts';
import { refreshWalkable } from '../src/world/map.ts';
import { startBend } from '../src/world/twists.ts';

/** A quiet run in the mines, with only the player on the first piece of its path. */
function startInMines() {
  const run = startTestRun({ act: 2 });
  enterStage(0, { tile: 'mine' });
  run.dialogActions = null;
  run.startingPicks = 0;
  run.enemies = [];
  run.powers = {};
  run.reserves = 0;
  run.roamingPacksLeft = 0;
  run.map.obstacles = [];
  refreshWalkable(run.map, run.hero, 700); // the grid still remembers them
  run.totals.regeneration = 0;
  run.hero.health = 1000; // enough for whole fights
  return run;
}

/** The elites of a new pack, without the grunts that come along. */
function spawnYellow(run: RunState, yellowKind: YellowKind, x: number, y: number) {
  spawnPack('yellow', x, y, { yellowKind });
  const elites = run.enemies.filter((enemy): enemy is EliteEnemy => enemy.elite !== undefined);
  run.enemies = elites;
  for (const elite of elites) {
    elite.modifiers = [];
    elite.abilityCooldown = 1000;
  }
  return elites;
}

function tick(seconds: number) {
  for (let count = Math.round(seconds / TICK_SECONDS); count > 0; count--) {
    updateGame(TICK_SECONDS);
  }
}

function tickUntil(condition: () => boolean, maxSeconds = 5) {
  for (let count = maxSeconds / TICK_SECONDS; count > 0 && !condition(); count--) {
    updateGame(TICK_SECONDS);
  }
  assert.ok(condition(), 'it never happened');
}

describe('yellow elites', () => {
  test('are only brutes in act 1, and twins only live on the train', () => {
    assert.deepEqual(HORDE_MIXES.drowned.yellowElites, ['brute']);
    assert.ok(HORDE_MIXES.miners.yellowElites.includes('hauler'));
    assert.ok(!HORDE_MIXES.miners.yellowElites.includes('twin'));
    const onTrain = WAVES.flatMap(({ packs }) => packs);
    assert.ok(onTrain.includes('hauler') && onTrain.includes('twin'));
  });

  test('never blink if they have another way to reach the player', () => {
    for (const kind of ['hauler', 'twin'] as const) {
      const picks = repeat(200, () => pickYellowModifiers(4, kind));
      assert.ok(picks.every((modifiers) => modifiers.length === 3));
      assert.ok(!picks.flat().includes('blinking'));
    }
  });
});

describe('the Hauler', () => {
  /** He stands along the path from the player, and throws right away. */
  function startThrow() {
    const run = startInMines();
    const [hauler] = spawnYellow(run, 'hauler', 170, -170);
    hauler.abilityCooldown = 0;
    updateGame(TICK_SECONDS);
    assert.equal(hauler.hook?.phase, 'aim');
    return { run, hauler };
  }

  test('pulls in whoever stays in the lane, and then hits them', () => {
    const { run, hauler } = startThrow();
    tickUntil(() => hauler.hook?.phase === 'reel');
    assert.equal(run.hitsTaken.hook, 1);
    tickUntil(() => hauler.hook?.phase === 'swing');
    const distance = Math.hypot(run.hero.x - hauler.x, run.hero.y - hauler.y);
    assert.ok(distance < 80, `still ${distance} away`);
    tickUntil(() => !hauler.hook);
    assert.equal(run.hitsTaken['hauler swing'], 1);
  });

  test('follows the player with his aim, but not to the very end', () => {
    const { run, hauler } = startThrow();
    const { hook } = hauler;
    const directionBefore = hook!.directionX;
    run.hero.x -= 50;
    updateGame(TICK_SECONDS);
    const directionThen = hook!.directionX;
    assert.notEqual(directionThen, directionBefore);
    tickUntil(() => hook!.secondsLeft < 0.3);
    const lockedDirection = hook!.directionX;
    run.hero.x += 80;
    tick(0.1);
    assert.equal(hook!.directionX, lockedDirection);
  });

  /** Leaves the lane once it is fixed. */
  function stepAside({ run, hauler }: ReturnType<typeof startThrow>, distance: number) {
    tickUntil(() => hauler.hook!.secondsLeft < 0.3);
    run.hero.x += distance;
    run.hero.y += distance;
  }

  test('is helpless after a miss', () => {
    const { run, hauler } = startThrow();
    stepAside({ run, hauler }, 70);
    tickUntil(() => hauler.hook?.phase === 'stuck');
    assert.equal(run.hitsTaken.hook, undefined);
    updateGame(TICK_SECONDS);
    assert.ok(hauler.stunSeconds > 1);
    tickUntil(() => !hauler.hook);
  });

  test('loses the player to a dodge, in flight and on the chain', () => {
    const inFlight = startThrow();
    tickUntil(() => inFlight.hauler.hook?.phase === 'fly');
    const { hook } = inFlight.hauler;
    tickUntil(() => Math.hypot(hook!.x - inFlight.run.hero.x, hook!.y - inFlight.run.hero.y) < 90);
    startDodge();
    tickUntil(() => hook!.phase === 'stuck');
    assert.equal(inFlight.run.hitsTaken.hook, undefined);

    const onChain = startThrow();
    tickUntil(() => onChain.hauler.hook?.phase === 'reel');
    assert.ok(startDodge());
    updateGame(TICK_SECONDS);
    assert.equal(onChain.hauler.hook?.phase, 'stuck');
    tickUntil(() => !onChain.hauler.hook);
    assert.equal(onChain.run.hitsTaken['hauler swing'], undefined);
  });

  test('drags ordinary monsters into a pile when he pulls his hook back', () => {
    const { run, hauler } = startThrow();
    const grunts = [40, 80, 110].map((place) =>
      spawnEnemy('grunt', place + 8, -place + 8, { speed: 0 }),
    );
    stepAside({ run, hauler }, -60);
    tickUntil(() => hauler.hook?.phase === 'return');
    tickUntil(() => !hauler.hook);
    for (const grunt of grunts) {
      const distance = Math.hypot(grunt.x - hauler.x, grunt.y - hauler.y);
      assert.ok(distance < 125, `left ${distance} away`);
      assert.ok(grunt.stunSeconds > 0);
    }
  });

  test('lets go when he dies', () => {
    const { run, hauler } = startThrow();
    tickUntil(() => hauler.hook?.phase === 'reel');
    kill(hauler);
    tick(0.1);
    const { x, y } = run.hero;
    tick(0.3);
    assert.deepEqual({ x: run.hero.x, y: run.hero.y }, { x, y });
  });

  test('hangs from the train after a bend, and takes twice the damage', () => {
    startTestRun({ act: 2 });
    startRide();
    const run = game.state;
    Object.assign(run, { startingPicks: 0, dialogActions: null, powers: {}, enemies: [] });
    run.ride!.breakSeconds = Infinity;
    run.hero.x = -100;
    const [hauler] = spawnYellow(run, 'hauler', 135, 0);
    hauler.maxHealth = 1000;
    hauler.health = 1000;
    startBend(run.ride!, 1);
    tickUntil(() => (hauler.hangingUntil ?? 0) > run.time);
    hitExactly(hauler, 10);
    assert.equal(hauler.health, 980);
    tick(3.2);
    hitExactly(hauler, 10);
    assert.equal(hauler.health, 970, 'he has climbed back up');
  });
});

describe('the Twins', () => {
  test('come as two, with a single reward for both', () => {
    const run = startInMines();
    const [first, second, ...others] = spawnYellow(run, 'twin', 170, -170);
    assert.equal(others.length, 0);
    assert.equal(first.twin, second);
    assert.equal(second.twin, first);
    kill(first);
    assert.ok(!run.drops.some(({ kind }) => kind === 'heal'));
    kill(second);
    assert.equal(run.drops.filter(({ kind }) => kind === 'heal').length, 1);
  });

  test('take turns to leap, and close in from two sides', () => {
    const run = startInMines();
    const [first, second] = spawnYellow(run, 'twin', 150, -150);
    let widestAngle = 0;
    first.abilityCooldown = 0;
    second.abilityCooldown = 0;
    for (let count = 0; count < 8 / TICK_SECONDS; count++) {
      updateGame(TICK_SECONDS);
      assert.ok(!(first.leap && second.leap), 'both at once');
      const angleTo = (twin: EliteEnemy) => Math.atan2(twin.y - run.hero.y, twin.x - run.hero.x);
      const difference = angleTo(first) - angleTo(second);
      widestAngle = Math.max(widestAngle, Math.acos(Math.cos(difference)));
    }
    assert.ok(run.enemyAttacks['twin leap'] >= 3);
    assert.ok(widestAngle > 1.6, `never more than ${widestAngle} apart`);
  });

  /** Both stand still, one on each side of the player, and are about to use their cord. */
  function startCord(useCount: number) {
    const run = startInMines();
    const [first, second] = spawnYellow(run, 'twin', 100, -100);
    Object.assign(first, { x: 90, y: -90, speed: 0 });
    Object.assign(second, { x: -90, y: 90, speed: 0 });
    const cord = first.cord!;
    Object.assign(cord, { secondsLeft: 0, useCount });
    updateGame(TICK_SECONDS);
    return { run, first, second, cord };
  }

  test('leap to both sides of the player at once, wherever they come from', () => {
    const run = startInMines();
    const [first, second] = spawnYellow(run, 'twin', 170, -170);
    Object.assign(first.cord!, { secondsLeft: 0 });
    tickUntil(() => first.cord!.phase === 'burn');
    const { hero } = run;
    const toFirst = Math.atan2(first.y - hero.y, first.x - hero.x);
    const toSecond = Math.atan2(second.y - hero.y, second.x - hero.x);
    assert.ok(Math.cos(toFirst - toSecond) < -0.8, 'on opposite sides');
    assert.ok(distanceToCord(first.cord!) < 25);
  });

  test('burn whoever stays between them when they pull their cord tight', () => {
    const { run, cord } = startCord(0);
    assert.equal(cord.phase, 'pull');
    tickUntil(() => cord.phase === 'burn');
    assert.equal(run.hitsTaken['burning cord'], undefined, 'not during the warning');
    tickUntil(() => cord.phase === 'slack');
    assert.ok(run.hitsTaken['burning cord'] >= 1);

    const careful = startCord(0);
    careful.run.hero.x += 40;
    careful.run.hero.y += 40;
    tickUntil(() => careful.cord.phase === 'slack');
    assert.equal(careful.run.hitsTaken['burning cord'], undefined);
  });

  test('sweep all around with it, swap sides, and are dizzy afterwards', () => {
    const { run, first, second, cord } = startCord(1);
    run.hero.x += 45;
    run.hero.y += 45;
    tickUntil(() => cord.phase === 'brace');
    assert.equal(run.hitsTaken['burning cord'], undefined);
    tickUntil(() => cord.phase === 'slack');
    assert.equal(run.hitsTaken['cord sweep'], 1);
    assert.ok(first.x < 0 && second.x > 0, 'they have swapped');
    assert.ok(first.stunSeconds > 0.8 && second.stunSeconds > 0.8);
  });

  test('miss whoever dodges the sweep', () => {
    const { run, cord } = startCord(1);
    run.hero.x += 45;
    run.hero.y += 45;
    tickUntil(() => cord.phase === 'spin');
    tickUntil(() => distanceToCord(cord) < 34);
    assert.ok(startDodge());
    tickUntil(() => cord.phase === 'slack');
    assert.equal(run.hitsTaken['cord sweep'], undefined);
  });

  test('leave the loose end to the last one, who swings it all around', () => {
    const { run, first, second, cord } = startCord(0);
    kill(first);
    assert.equal(cord.owner, second);
    Object.assign(cord, { secondsLeft: 0 });
    Object.assign(second, { x: -60, y: 60, abilityCooldown: 1000 });
    updateGame(TICK_SECONDS);
    assert.equal(cord.phase, 'windUp');
    tickUntil(() => cord.phase === 'slack');
    assert.equal(run.hitsTaken['cord lash'], 1);
  });

  test('share their modifiers, until only one is left', () => {
    const run = startInMines();
    const { modifiers } = spawnPack('yellow', 150, -150, { yellowKind: 'twin', modifierCount: 3 });
    const [first, second] = run.enemies as EliteEnemy[];
    assert.equal(first.modifiers.length, 2);
    assert.equal(second.modifiers.length, 1);
    kill(first);
    assert.deepEqual(second.modifiers, modifiers);
  });

  test('make the one who is left furious', () => {
    const run = startInMines();
    const [first, second] = spawnYellow(run, 'twin', 150, -150);
    second.health = second.maxHealth * 0.2;
    const { speed } = second;
    kill(first);
    assert.equal(second.isFurious, true);
    assert.ok(second.speed > speed);
    assert.ok(Math.abs(second.health / second.maxHealth - 0.5) < 0.001);
    kill(second);
    assert.ok(!first.isFurious);
  });
});
