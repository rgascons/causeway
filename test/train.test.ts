/** The last train: its waves, and what bends and beams do to everyone aboard. */
import { startTestRun, withSeed } from './helpers.ts';
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { WAVES } from '../src/data/waves.ts';
import { spawnEnemy, spawnPack } from '../src/enemies/spawn.ts';
import { startDodge } from '../src/game/dodge.ts';
import { spawnDrop } from '../src/game/loot.ts';
import { countWaveEnemies, rideProgress, startRide } from '../src/game/ride.ts';
import { startRun } from '../src/game/run.ts';
import * as game from '../src/game/state.ts';
import { TICK_SECONDS, updateGame } from '../src/game/update.ts';
import { bank } from '../src/save/bank.ts';
import type { Ride, RunState } from '../src/types/index.ts';
import { acceptInputAfter, chooseAction, dialogElement } from '../src/ui/dialog.ts';
import { openStartScreen } from '../src/ui/start.ts';
import { distanceToGround } from '../src/world/geometry.ts';
import { cellAt, isCellOpen } from '../src/world/grid.ts';
import { keepOnGround } from '../src/world/paths.ts';
import { TRAIN_HALF_LENGTH, TRAIN_HALF_WIDTH, TRAIN_SPEED } from '../src/world/train.ts';
import { hangBeam, startBend } from '../src/world/twists.ts';
import { playRun } from '../tools/bot/index.ts';

/** A ride without powers, dialogs or monsters, which stays in the break before its first wave. */
function startTestRide(): RunState & { ride: Ride } {
  startTestRun({ act: 2 });
  startRide();
  const { state } = game;
  state.startingPicks = 0;
  state.dialogActions = null;
  state.powers = {};
  state.totals.regeneration = 0;
  state.ride!.breakSeconds = Infinity;
  return state as RunState & { ride: Ride };
}

function tick(seconds: number) {
  for (let count = Math.round(seconds / TICK_SECONDS); count > 0; count--) {
    updateGame(TICK_SECONDS);
  }
}

describe('the train', () => {
  test('is one piece of ground from end to end, and nobody can leave it', () => {
    startTestRide();
    const { ground } = game.state.map;
    for (let y = -TRAIN_HALF_LENGTH + 40; y < TRAIN_HALF_LENGTH - 40; y += 10) {
      for (const x of [-60, 0, 60]) {
        assert.ok(distanceToGround(ground, x, y) < -20, `a hole at ${x}, ${y}`);
      }
    }
    const body = { x: 900, y: 300 };
    keepOnGround(body, 15);
    assert.ok(Math.abs(body.x) <= TRAIN_HALF_WIDTH);
    assert.ok(isCellOpen(cellAt(0, TRAIN_HALF_LENGTH - 80)));
  });

  test('stays where it is while the scenery rushes past, and never through it', () => {
    const run = startTestRide();
    const [first] = run.map.decorations;
    const { y } = first;
    tick(0.5);
    assert.ok(first.y > y);
    withSeed(1, () => tick(20));
    for (const { x, kind } of run.map.decorations) {
      assert.ok(Math.abs(x) > TRAIN_HALF_WIDTH + 50, `${kind} on the train`);
    }
  });
});

describe('waves', () => {
  test('end when everyone is gone, and give a power and some health', () => {
    const run = startTestRide();
    run.ride.breakSeconds = 0;
    tick(0.1);
    assert.equal(run.ride.isWaveRunning, true);
    assert.equal(countWaveEnemies(), WAVES[0].monsterCount);

    run.ride.monstersLeft = 0;
    tick(1); // whoever was climbing is aboard by now
    assert.ok(run.enemies.length > 0, 'they are still here');
    assert.equal(run.stage, 0);
    run.hero.health = 50;
    run.enemies = [];
    run.drops = [];
    updateGame(TICK_SECONDS);
    updateGame(TICK_SECONDS); // with nothing to collect, it goes on right away
    assert.equal(run.stage, 1);
    assert.ok(run.hero.health > 60);
    assert.equal(run.ride.isWaveRunning, false);
    assert.ok(rideProgress() >= 1 / WAVES.length);

    updateGame(TICK_SECONDS);
    assert.match(dialogElement.innerHTML, /Wave cleared. Choose a power/);
  });

  test('send exactly as many monsters as they say, and every pack', () => {
    const run = startTestRide();
    run.stage = 3;
    run.ride.breakSeconds = 0;
    const { monsterCount, packs } = WAVES[3];
    const kinds: string[] = [];
    withSeed(3, () => {
      for (let count = 0; count < 60 * 60 && run.stage === 3 && !run.isOver; count++) {
        run.dialogActions = null;
        run.hero.health = run.totals.maxHealth;
        for (const enemy of run.enemies) {
          if (enemy.elite && enemy.pack.aliveCount > 0) {
            kinds.push(enemy.pack.yellowKind ?? enemy.elite);
            enemy.pack.aliveCount = 0;
          }
        }
        run.enemies = run.enemies.filter((enemy) => enemy.elite && !run.ride.climbingCount);
        updateGame(TICK_SECONDS);
        if (run.ride.monstersLeft === 0 && run.ride.climbingCount === 0) {
          run.enemies = [];
        }
      }
    });
    assert.deepEqual(kinds, packs);
    assert.ok(monsterCount > 0);
    assert.equal(run.isOver, true, 'it was the last wave');
    assert.match(dialogElement.innerHTML, /You cleared all 4 waves/);
  });

  test('never send diggers, who would need a floor to dig in', () => {
    const { maps } = withSeed(2, () => playRun({ ridesTrain: true, damageForgiven: 1 }));
    assert.equal(maps.length, WAVES.length);
    const names = maps.flatMap(({ damageTaken }) => Object.keys(damageTaken));
    assert.ok(names.length > 0);
    assert.ok(!names.some((name) => name.includes('digger')), names.join(', '));
  });
});

describe('after a wave', () => {
  /** Clears the first wave with some loot on the ground, at both ends of the train. */
  function clearWaveWithLoot() {
    const run = startTestRide();
    run.ride.isWaveRunning = true;
    run.ride.packsLeft = [];
    for (let index = 0; index < 60; index++) {
      spawnDrop({ kind: 'xp', amount: 1 }, (index % 5) * 50 - 100, index * 20 - 600);
    }
    spawnDrop({ kind: 'gold', amount: 40 }, 0, 600);
    run.hero.health = 50;
    updateGame(TICK_SECONDS);
    assert.ok(run.ride.magnet);
    return run;
  }

  test('everything flies to the player, the nearest first, and none of it is lost', () => {
    const run = clearWaveWithLoot();
    const xpBefore = run.xp;
    const { level } = run;
    const counts: number[] = [];
    for (let count = 0; count < 180 && run.ride.magnet; count++) {
      updateGame(TICK_SECONDS);
      counts.push(run.drops.length);
      assert.equal(run.dialogActions, null, 'no menu in between');
    }
    assert.ok(counts.length > 60 && counts.length < 160, `it took ${counts.length} ticks`);
    assert.ok(counts[30] > 0 && counts[30] < 61, 'they arrive one after another');
    assert.equal(run.drops.length, 0);
    assert.equal(run.gold, 40);
    assert.ok(run.level > level || run.xp > xpBefore);
    assert.equal(run.stage, 1);
  });

  test('menus open once it is over', () => {
    const run = clearWaveWithLoot();
    for (let count = 0; count < 180 && !run.dialogActions; count++) {
      updateGame(TICK_SECONDS);
    }
    assert.equal(run.ride.magnet, null);
    assert.match(dialogElement.innerHTML, /Wave cleared. Choose a power/);
  });

  test('beams and bends that were still coming are called off', () => {
    const run = startTestRide();
    run.ride.isWaveRunning = true;
    run.ride.twistCooldown = 100;
    hangBeam(run.ride, 'all');
    startBend(run.ride);
    updateGame(TICK_SECONDS);
    assert.deepEqual(run.ride.beams, []);
    assert.equal(run.ride.bend, null);
  });

  test('nothing hurts the player until they have everything', () => {
    const run = clearWaveWithLoot();
    hangBeam(run.ride, 'all');
    run.ride.beams[0].y = -60;
    tick(0.4);
    assert.ok(run.ride.magnet);
    assert.ok(run.ride.beams[0].hasPassedHero);
    assert.equal(run.hero.health, 50);
  });
});

describe('a bend', () => {
  test('throws monsters off, and only the outer ones', () => {
    const run = startTestRide();
    run.hero.x = -100;
    const outer = spawnEnemy('grunt', 135, 0);
    const inner = spawnEnemy('grunt', -40, 40);
    startBend(run.ride, 1);
    tick(1.4);
    assert.ok(!outer.isDead, 'nobody falls during the warning');
    outer.x = 135;
    inner.x = -40;
    tick(0.4);
    assert.ok(outer.isDead);
    assert.ok(!inner.isDead);
    assert.equal(run.kills, 1);
    assert.equal(run.drops.length, 1, 'its XP stays');
  });

  test('hurts elites instead of throwing them off', () => {
    const run = startTestRide();
    run.hero.x = -100;
    spawnPack('yellow', 130, 0, { yellowKind: 'brute' }); // a Hauler would hang on
    const elite = run.enemies.find((enemy) => enemy.elite)!;
    run.enemies = [elite];
    elite.stunSeconds = 10;
    startBend(run.ride, 1);
    tick(1.6);
    elite.stunSeconds = 0;
    elite.x = 150;
    tick(0.1);
    assert.ok(!elite.isDead);
    assert.ok(elite.health < elite.maxHealth);
  });

  test('pulls the player along, but only hurts them at the edge', () => {
    const run = startTestRide();
    startBend(run.ride, -1);
    tick(1.5 + 0.7);
    assert.ok(run.hero.x < -60);
    assert.equal(run.hero.health, run.totals.maxHealth);
    tick(1.4);
    assert.ok(run.hero.health < run.totals.maxHealth);
    const { health } = run.hero;
    tick(2);
    assert.equal(run.ride.bend, null);
    assert.equal(run.hero.health, health, 'it is over');
  });
});

describe('a low beam', () => {
  /** Lets one pass over, with a dodge this many seconds before it arrives. */
  function passUnder(reach: 'all' | 'left' | 'right', dodgeLead?: number) {
    const run = startTestRide();
    run.hero.x = 80;
    const { health } = run.hero;
    hangBeam(run.ride, reach);
    const arrival = -run.ride.beams[0].y / TRAIN_SPEED;
    if (dodgeLead === undefined) {
      tick(arrival + 0.5);
    } else {
      tick(arrival - dodgeLead);
      assert.ok(startDodge());
      run.hero.dashX = 0; // on the spot
      run.hero.dashY = 0;
      tick(dodgeLead + 0.5);
    }
    return health - run.hero.health;
  }

  test('hits whoever stands under it', () => {
    assert.ok(passUnder('all') > 10);
    assert.ok(passUnder('right') > 10);
  });

  test('misses whoever stands beside it, or dodges anywhere near in time', () => {
    assert.equal(passUnder('left'), 0);
    for (const lead of [0.05, 0.15, 0.3, 0.4]) {
      assert.equal(passUnder('all', lead), 0, `dodged ${lead} seconds before`);
    }
    assert.ok(passUnder('all', 0.8) > 0, 'much too early');
  });

  test('fells ordinary monsters, but not elites', () => {
    const run = startTestRide();
    run.hero.x = 80;
    spawnPack('yellow', -60, -300, { yellowKind: 'brute' });
    const elite = run.enemies.find((enemy) => enemy.elite)!;
    const grunt = spawnEnemy('grunt', -60, -400);
    run.enemies = [elite, grunt];
    elite.stunSeconds = 10;
    grunt.stunSeconds = 10;
    hangBeam(run.ride, 'left');
    tick(2);
    assert.ok(grunt.isDead);
    assert.ok(!elite.isDead);
    assert.ok(elite.health < elite.maxHealth);
  });
});

describe('a ride', () => {
  test('is practice: it earns no gold and unlocks nothing', () => {
    const { isFinished, isWon, goldKept } = withSeed(4, () =>
      playRun({ ridesTrain: true, damageForgiven: 1, canEvolve: false }),
    );
    assert.deepEqual(
      { isFinished, isWon, goldKept },
      { isFinished: true, isWon: true, goldKept: 0 },
    );
    assert.equal(game.isPracticeRun(), true);
    assert.equal(bank.actsBeaten, 0);
    startRun();
    assert.equal(game.state.ride, null, 'the next run is an ordinary one');
  });

  test('begins from the practice buttons, with any class', (context) => {
    Object.assign(globalThis, { location: { search: '?practice' } });
    context.after(() => Reflect.deleteProperty(globalThis, 'location'));
    startTestRun();
    openStartScreen();
    assert.match(dialogElement.innerHTML, /Ride the last train, 4 waves/);
    for (const key of ['t', '7']) {
      acceptInputAfter(-1);
      chooseAction(key);
    }
    assert.equal(game.state.classId, 'canary');
    assert.equal(game.currentStageName(), 'Wave 1');
  });
});
