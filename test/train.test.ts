/** The last train: its waves, and what bends and beams do to everyone aboard. */
import { kill, passTime, startTestRun, withFixedRandom, withSeed } from './helpers.ts';
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { BOSSES } from '../src/data/boss.ts';
import { WAVES } from '../src/data/waves.ts';
import { spawnEnemy, spawnPack } from '../src/enemies/spawn.ts';
import { isBossFightActive } from '../src/enemies/boss.ts';
import { openHole } from '../src/enemies/holes.ts';
import { startDodge } from '../src/game/dodge.ts';
import { spawnDrop } from '../src/game/loot.ts';
import { sendMonsters, sendRival } from '../src/game/boarding.ts';
import {
  countWaveEnemies,
  currentWave,
  rideProgress,
  startRide,
  startRideAtStation,
} from '../src/game/ride.ts';
import { startRun } from '../src/game/run.ts';
import * as game from '../src/game/state.ts';
import { TICK_SECONDS, updateGame } from '../src/game/update.ts';
import { bank } from '../src/save/bank.ts';
import type { BossFight, Pack, Ride, RunState } from '../src/types/index.ts';
import { acceptInputAfter, chooseAction, dialogElement } from '../src/ui/dialog.ts';
import { openStartScreen } from '../src/ui/start.ts';
import { startWagonFire } from '../src/world/burning-wagon.ts';
import { distanceToGround } from '../src/world/geometry.ts';
import { cellAt, isCellOpen } from '../src/world/grid.ts';
import { keepOnGround, updatePathfinding } from '../src/world/paths.ts';
import { CANNON_OFFSET, RIVAL_X } from '../src/world/rival-train.ts';
import {
  TRAIN_HALF_LENGTH,
  TRAIN_HALF_WIDTH,
  TRAIN_SPEED,
  trainRear,
  WAGON_LENGTH,
} from '../src/world/train.ts';
import { startTunnel, tunnelDarkness } from '../src/world/tunnel.ts';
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

  for (const [index, { name, packs, givesItem, isFinale }] of WAVES.entries()) {
    if (isFinale) {
      continue;
    }
    test(`${name}: every pack comes, and it always ends`, () => {
      const run = startTestRide();
      run.stage = index;
      run.ride.breakSeconds = 0;
      const kinds: string[] = [];
      let lastPack: Pack | undefined;
      for (let count = 0; count < 150 / TICK_SECONDS && !run.ride.magnet; count++) {
        run.dialogActions = null;
        run.hero.health = run.totals.maxHealth;
        for (const { pack } of run.enemies) {
          if (pack && pack.aliveCount > 0) {
            kinds.push(pack.yellowKind ?? pack.kind);
            pack.aliveCount = 0; // so that it is only counted once
            lastPack = pack;
          }
        }
        run.enemies = [];
        updateGame(TICK_SECONDS);
      }
      assert.ok(run.ride.magnet, 'it never ended');
      assert.deepEqual(kinds, packs);
      assert.equal(Boolean(lastPack?.alwaysDropsItem), Boolean(givesItem));
    });
  }

  test('every other one gives an item for certain', () => {
    assert.deepEqual(
      WAVES.map(({ givesItem }) => Boolean(givesItem)),
      // there is nobody to drop one at the end of the line
      WAVES.map(({ isFinale }, index) => index % 2 === 1 && !isFinale),
    );
    const run = startTestRide();
    spawnPack('blue', 100, 0, { alwaysDropsItem: true });
    withFixedRandom(0.99, () => run.enemies.forEach(kill));
    assert.equal(run.drops.filter(({ kind }) => kind === 'item').length, 1);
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

describe('a tunnel', () => {
  test('is dark between its two arches, and ends by itself', () => {
    const run = startTestRide();
    startTunnel(run.ride);
    assert.equal(tunnelDarkness(run.ride), 0);
    tick(3.2);
    assert.equal(tunnelDarkness(run.ride), 1);
    tick(16);
    assert.equal(run.ride.tunnel, null);
    assert.equal(tunnelDarkness(run.ride), 0);
  });

  test('lets monsters drop from the ceiling, and not only at the edges', () => {
    const run = startTestRide();
    run.ride.tunnel = { entryY: 1000, exitY: -1000 };
    const places = new Set<boolean>();
    for (let count = 0; count < 40; count++) {
      run.ride.monstersLeft = 5;
      run.ride.boardingCooldown = 0;
      run.effects = [];
      sendMonsters(run.ride, WAVES[4], TICK_SECONDS);
      const ring = run.effects.find(({ kind }) => kind === 'ring') as { x: number };
      places.add(Math.abs(ring.x) < 100);
      run.ride.climbingCount = 0;
    }
    assert.ok(places.has(true));
  });
});

describe('the second train', () => {
  /** Lets it dock. Its monsters are gone, and no more will come. */
  function startDocked() {
    const run = startTestRide();
    run.stage = 6;
    run.ride.isWaveRunning = true;
    run.ride.monstersLeft = 60;
    run.ride.packsLeft = [...WAVES[6].packs];
    run.ride.twistCooldown = Infinity;
    run.ride.boardingCooldown = Infinity;
    sendRival(run.ride, WAVES[6]);
    const rival = run.ride.rival!;
    const passengerCount = run.ride.climbingCount;
    return { run, rival, passengerCount };
  }

  function dockWithoutMonsters() {
    const docked = startDocked();
    const { run, rival } = docked;
    rival.crews = [];
    run.ride.climbingCount = 1; // so that the wave goes on
    passTime(2.7);
    assert.equal(rival.phase, 'docked');
    return docked;
  }

  test('comes exactly once in the waves that have it', () => {
    for (const index of WAVES.keys()) {
      if (WAVES[index].isFinale) {
        continue;
      }
      const run = startTestRide();
      run.stage = index;
      run.ride.breakSeconds = 0;
      let visits = 0;
      let wasThere = false;
      for (let count = 0; count < 150 / TICK_SECONDS && !run.ride.magnet; count++) {
        run.dialogActions = null;
        run.pendingLevelUps = 0;
        run.hero.health = run.totals.maxHealth;
        run.enemies = [];
        updateGame(TICK_SECONDS);
        const isThere = run.ride.rival !== null;
        visits += isThere && !wasThere ? 1 : 0;
        wasThere = isThere;
      }
      assert.ok(run.ride.magnet, `wave ${index + 1} never ended`);
      assert.equal(visits, WAVES[index].hasRival ? 1 : 0, `wave ${index + 1}`);
    }
  });

  test('brings guards and boarders, and stays for a while', () => {
    const { run, rival, passengerCount } = startDocked();
    assert.ok(passengerCount >= 2 + 6 * 3, 'two packs and six groups');
    assert.equal(run.ride.packsLeft.length, 2);
    passTime(2.7);
    assert.ok(
      run.enemies.some(({ x }) => x < -260),
      'some guard it',
    );
    passTime(5);
    assert.ok(run.enemies.length + run.kills >= passengerCount, 'and the rest came across');
    passTime(17);
    assert.equal(rival.phase, 'docked');
  });

  test('can be walked to while it is docked, and only then', () => {
    const { run } = dockWithoutMonsters();
    const across = { x: RIVAL_X, y: 200 };
    keepOnGround(across, 15);
    assert.equal(across.x, RIVAL_X);
    updatePathfinding();
    assert.ok(run.map.stepsToHero[cellAt(RIVAL_X, 200)] > 0, 'there is a way');

    run.ride.rival!.phase = 'warning';
    run.ride.rival!.secondsLeft = 0;
    updateGame(TICK_SECONDS);
    const tooLate = { x: RIVAL_X, y: 200 };
    keepOnGround(tooLate, 15);
    assert.ok(tooLate.x > -TRAIN_HALF_WIDTH);
  });

  test('shells the player on their own train, and marks where', () => {
    const { run, rival } = dockWithoutMonsters();
    for (let count = 0; count < 300 && rival.shells.length === 0; count++) {
      updateGame(TICK_SECONDS);
    }
    assert.equal(rival.shells.length, 3);
    assert.ok(rival.shells.every(({ secondsLeft }) => secondsLeft > 1));
    run.hero.x = rival.shells[0].x;
    run.hero.y = rival.shells[0].y;
    for (let count = 0; count < 100 && !run.hitsTaken.cannon; count++) {
      updateGame(TICK_SECONDS);
    }
    assert.equal(run.hitsTaken.cannon, 1);
  });

  test('loses its cannon to whoever stands beside it, which gives a level', () => {
    const { run, rival } = dockWithoutMonsters();
    run.hero.x = CANNON_OFFSET.x + 20;
    run.hero.y = CANNON_OFFSET.y + 60;
    const grunt = spawnEnemy('grunt', RIVAL_X, 0, { speed: 0 });
    const { level } = run;
    for (let count = 0; count < 200 && rival.hasCannon; count++) {
      updateGame(TICK_SECONDS);
    }
    assert.equal(rival.hasCannon, false);
    assert.equal(run.level, level + 1);
    assert.ok(grunt.isDead, 'the blast reaches others');
    assert.ok(rival.secondsLeft <= 10, 'it leaves soon');
    assert.ok(!run.map.obstacles.some(({ kind }) => kind === 'cannon'));
  });

  test('throws back whoever is still aboard when it leaves, and carries monsters off', () => {
    const { run, rival } = dockWithoutMonsters();
    rival.hasCannon = false;
    const grunt = spawnEnemy('grunt', RIVAL_X, 300, { speed: 0 });
    spawnPack('yellow', RIVAL_X, 200, { yellowKind: 'brute' });
    const elite = run.enemies.find((enemy) => enemy.elite)!;
    run.enemies = [grunt, elite];
    run.hero.x = RIVAL_X;
    run.hero.y = -100;
    run.hero.health = 80;
    const { kills } = run;
    rival.phase = 'warning';
    rival.secondsLeft = 0;
    updateGame(TICK_SECONDS);
    assert.ok(run.hero.x > -TRAIN_HALF_WIDTH);
    assert.equal(run.hitsTaken['left behind'], 1);
    assert.ok(elite.x > -TRAIN_HALF_WIDTH, 'elites are not lost');
    assert.ok(!run.enemies.includes(grunt));
    assert.equal(run.kills, kills, 'but nobody earned that');
    tick(0.5);
    assert.ok(Math.abs(run.hero.x) < TRAIN_HALF_WIDTH);
  });

  test('leaves at once when the wave is over, without hurting anyone', () => {
    const { run } = dockWithoutMonsters();
    run.hero.x = RIVAL_X;
    run.hero.y = 0;
    run.hero.health = 80;
    run.ride.climbingCount = 0;
    run.ride.monstersLeft = 0;
    run.ride.packsLeft = [];
    run.enemies = [];
    updateGame(TICK_SECONDS);
    assert.equal(run.ride.rival!.phase, 'leaving');
    assert.ok(run.hero.x > -TRAIN_HALF_WIDTH);
    assert.equal(run.hitsTaken['left behind'], undefined);
    assert.ok(run.hero.health >= 80);
  });
});

describe('the burning wagon', () => {
  function startFire() {
    const run = startTestRide();
    run.stage = 8;
    run.ride.isWaveRunning = true;
    run.ride.climbingCount = 1; // so that the wave goes on
    run.ride.twistCooldown = Infinity;
    run.ride.hasBurned = true;
    run.hero.y = -300;
    startWagonFire(run.ride);
    return run;
  }

  test('fills with flames and drops off, and the train stays shorter', () => {
    const run = startFire();
    const rear = trainRear(run.ride);
    passTime(8);
    const flames = run.firePatches.filter(({ isFriendly }) => !isFriendly);
    assert.ok(flames.length > 20);
    assert.ok(
      flames.every(({ y }) => y > rear - WAGON_LENGTH),
      'only on the last wagon',
    );
    passTime(4);
    assert.equal(run.ride.wagonCount, 2);
    assert.equal(trainRear(run.ride), rear - WAGON_LENGTH - 26);
    assert.equal(run.firePatches.length, 0);
    const body = { x: 0, y: rear - 100 };
    keepOnGround(body, 15);
    assert.ok(body.y < trainRear(run.ride));
    assert.ok(run.ride.looseWagon!.distance > 0);
    passTime(5);
    assert.equal(run.ride.looseWagon, null);
  });

  test('throws those who stay on it forward, but carries off ordinary monsters', () => {
    const run = startFire();
    passTime(10.8);
    const grunt = spawnEnemy('grunt', 100, 500, { speed: 0 });
    const elite = spawnPack('yellow', 0, 450, { yellowKind: 'brute' });
    run.hero.y = 600;
    run.hero.health = 80;
    run.hero.invulnerableSeconds = 0;
    run.hero.nextFireHitAt = Infinity; // the flames are not what this is about
    for (let count = 0; count < 60 && run.ride.wagonFire; count++) {
      updateGame(TICK_SECONDS);
    }
    const rear = trainRear(run.ride);
    assert.ok(run.hero.y < rear);
    assert.equal(run.hitsTaken['left behind'], 1);
    assert.ok(!run.enemies.includes(grunt));
    const leader = run.enemies.find((enemy) => enemy.pack === elite)!;
    assert.ok(leader.y < rear);
  });

  test('leaves no plank into thin air when the second train comes later', () => {
    const run = startTestRide();
    run.ride.wagonCount = 2;
    run.stage = 10;
    run.ride.monstersLeft = 50;
    run.ride.packsLeft = ['blue', 'blue'];
    sendRival(run.ride, WAVES[10]);
    assert.deepEqual(run.ride.rival!.planks, [-330, 0]);
  });
});

describe('the end of the line', () => {
  /** Steps off the train, with both bosses about to land. */
  function startFinale() {
    startTestRun({ act: 2 });
    startRideAtStation('delver', 3);
    const { state } = game;
    updateGame(TICK_SECONDS);
    assert.match(dialogElement.innerHTML, /The end of the line/);
    acceptInputAfter(-1);
    chooseAction('g');
    state.powers = {};
    const [bellringer, foreman] = game.bossFights();
    return { run: state, bellringer, foreman };
  }

  /** Both have landed, are alone with the player, and do nothing by themselves. */
  function startQuietFinale() {
    const finale = startFinale();
    passTime(3.5);
    const { run, bellringer, foreman } = finale;
    run.enemies = [bellringer.boss!, foreman.boss!];
    for (const fight of [bellringer, foreman]) {
      fight.reinforcementCooldown = Infinity;
      fight.carrierCooldown = Infinity;
      fight.state = 'stuck';
      fight.stateSeconds = Infinity;
      fight.hazards = [];
      fight.shockwaves = [];
    }
    foreman.lampOffSeconds = 1000;
    return finale;
  }

  test('has both bosses, who land on different sides', () => {
    const { run, bellringer, foreman } = startFinale();
    assert.deepEqual([bellringer.id, foreman.id], ['bellringer', 'foreman']);
    assert.equal(isBossFightActive(), true);
    passTime(3);
    const [first, second] = [bellringer.boss!, foreman.boss!];
    assert.ok(Math.hypot(first.x - second.x, first.y - second.y) > 200);
    assert.ok(first.maxHealth > BOSSES.bellringer.health, 'the player is stronger by now');
    assert.equal(run.isOver, false);
  });

  test('lets a charge into the other boss stun them both', () => {
    const { bellringer, foreman } = startQuietFinale();
    for (const [charging, other] of [
      [bellringer, foreman],
      [foreman, bellringer],
    ]) {
      Object.assign(charging.boss!, { x: -200, y: 0 });
      Object.assign(other.boss!, { x: 150, y: 0 });
      other.state = 'walk';
      other.stateSeconds = Infinity;
      foreman.lampOffSeconds = 0;
      charging.state = 'charge';
      charging.stateSeconds = 2;
      charging.chargeAngle = 0;
      for (let count = 0; count < 60 && charging.state === 'charge'; count++) {
        passTime(TICK_SECONDS);
      }
      assert.equal(charging.state, 'crash');
      assert.equal(other.state, 'crash');
      assert.ok(foreman.lampOffSeconds > 2, 'his lamp goes out as well');
    }
  });

  test('lets the Bellringer fall into the holes of the Foreman', () => {
    const { run, bellringer } = startQuietFinale();
    openHole({ x: 0, y: 200 });
    Object.assign(bellringer.boss!, { x: -200, y: 200 });
    bellringer.state = 'charge';
    bellringer.stateSeconds = 2;
    bellringer.chargeAngle = 0;
    passTime(0.6);
    assert.equal(bellringer.state, 'crash');
    assert.ok(bellringer.trap);
    passTime(2.5);
    assert.equal(bellringer.trap, null);
    assert.ok(!run.map.obstacles.some(({ kind }) => kind === 'hole'));
  });

  test('goes on until both have fallen, and then the ride is won', () => {
    const { run, bellringer, foreman } = startQuietFinale();
    const defeat = (fight: BossFight) => {
      for (let phase = 0; phase < 3; phase++) {
        fight.state = 'stuck';
        kill(fight.boss!);
        passTime(TICK_SECONDS);
      }
      assert.equal(fight.isWon, true);
    };
    defeat(bellringer);
    assert.equal(isBossFightActive(), true);
    assert.equal(run.ride!.magnet, null);
    assert.ok(run.enemies.includes(foreman.boss!), 'the other one still stands');
    foreman.lampOffSeconds = 1000;
    defeat(foreman);
    assert.equal(isBossFightActive(), false);
    for (let count = 0; count < 240 && !run.isOver; count++) {
      passTime(TICK_SECONDS);
    }
    assert.equal(run.record.result, 'won');
    assert.match(dialogElement.innerHTML, /You cleared all 12 waves/);
    assert.equal(bank.actsBeaten, 1, 'and no act counts as beaten');
  });
});

describe('a station', () => {
  /** Clears the wave before the first station, and rides on until the choice opens. */
  function rideToStation() {
    const run = startTestRide();
    run.stage = 3;
    run.ride.isWaveRunning = true;
    run.drops = [];
    run.hero.health = 40;
    for (let count = 0; count < 900; count++) {
      run.bonusPicks = 0;
      run.pendingLevelUps = 0;
      updateGame(TICK_SECONDS);
      if (run.dialogActions) {
        break;
      }
    }
    assert.match(dialogElement.innerHTML, /Which way from here/);
    acceptInputAfter(-1);
    return run;
  }

  test('stops the train beside its platform, and no wave begins before the choice', () => {
    const run = rideToStation();
    assert.equal(run.ride.speedShare, 0);
    assert.equal(run.ride.station!.y, 0);
    assert.equal(run.ride.isWaveRunning, false);
    chooseAction('1');
    assert.equal(run.ride.stretch, 'calm');
    tick(3);
    assert.equal(run.ride.speedShare, 1, 'at full speed again');
    tick(3);
    assert.equal(run.ride.station, null);
  });

  test('heals those who take the calm way', () => {
    const run = rideToStation();
    const { health } = run.hero;
    chooseAction('1');
    assert.ok(Math.abs(run.hero.health - health - run.totals.maxHealth * 0.4) < 1);
    assert.equal(currentWave().monsterCount, WAVES[4].monsterCount);
  });

  test('sends more monsters on the wild way, and gives two powers a wave', () => {
    const run = rideToStation();
    chooseAction('2');
    assert.equal(run.ride.stretch, 'wild');
    assert.equal(currentWave().monsterCount, Math.round(WAVES[4].monsterCount * 1.25));
    run.ride.isWaveRunning = true;
    run.ride.monstersLeft = 0;
    run.enemies = [];
    run.drops = [];
    updateGame(TICK_SECONDS);
    updateGame(TICK_SECONDS);
    assert.equal(run.stage, 5);
    assert.equal(run.bonusPicks, 2);
  });
});

describe('a ride', () => {
  test('can begin at the first station in practice', () => {
    startTestRun({ act: 2 });
    startRideAtStation('delver');
    const { state } = game;
    assert.equal(game.currentStageName(), 'Wave 5');
    assert.ok(state.powers.pickaxes);
    updateGame(TICK_SECONDS);
    assert.match(dialogElement.innerHTML, /Which way from here/);
    assert.equal(game.isPracticeRun(), true);
  });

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
    assert.match(dialogElement.innerHTML, /Ride the last train, 12 waves/);
    for (const key of ['t', '7']) {
      acceptInputAfter(-1);
      chooseAction(key);
    }
    assert.equal(game.state.classId, 'canary');
    assert.equal(game.currentStageName(), 'Wave 1');
  });
});
