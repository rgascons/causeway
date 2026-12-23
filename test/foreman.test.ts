/** The rules of the fight with the Foreman, the boss of act 2. */
import { hitExactly, kill, passTime, repeat, startTestRun, withSeed } from './helpers.ts';
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { ACTS, lastStageOf } from '../src/data/acts.ts';
import { FOREMAN } from '../src/data/boss.ts';
import { FOREMAN_ATTACKS, shakeLamp } from '../src/enemies/foreman.ts';
import { findHoles, HOLE_RADIUS, openHole } from '../src/enemies/holes.ts';
import { LAMPLIGHT_RADIUS } from '../src/enemies/lamplight.ts';
import { spawnEnemy } from '../src/enemies/spawn.ts';
import { explode } from '../src/game/combat.ts';
import { startDodge } from '../src/game/dodge.ts';
import { findNearestEnemies } from '../src/game/powers.ts';
import { finishRun } from '../src/game/run.ts';
import { input } from '../src/game/state.ts';
import { TICK_SECONDS } from '../src/game/update.ts';
import { bank } from '../src/save/bank.ts';
import { dialogElement } from '../src/ui/dialog.ts';
import { cellAt, cellCenter, isCellOpen } from '../src/world/grid.ts';
import { updatePathfinding } from '../src/world/paths.ts';
import { playRun } from '../tools/bot/index.ts';

const MINES = 2;

/** Walks into the arena without any powers, and waits until the Foreman is there. */
function startTestFight() {
  const run = startTestRun({ act: MINES, stage: lastStageOf(ACTS[MINES - 1]) });
  const arena = run.map.arena!;
  run.powers = {};
  run.hero.x = arena.x - 200;
  run.hero.y = arena.y;
  passTime(2);
  const fight = run.bossFight!;
  const boss = fight.boss!;
  run.enemies = [boss];
  fight.reinforcementCooldown = Infinity;
  return { run, arena, fight, boss };
}

/** Lets him stand still, so that he only does what the test asks for. */
function keepBusy({ fight }: ReturnType<typeof startTestFight>) {
  fight.state = 'stuck';
  fight.stateSeconds = Infinity;
}

function passTimeUntil(isDone: () => boolean, maxSeconds = 8) {
  for (let seconds = 0; seconds < maxSeconds && !isDone(); seconds += TICK_SECONDS) {
    passTime(TICK_SECONDS);
  }
  assert.ok(isDone(), 'it never happened');
}

test('he cannot be hit under the ground, and his burst leaves a hole', () => {
  const { run, fight, boss } = startTestFight();
  fight.lampOffSeconds = 100;
  FOREMAN_ATTACKS.burrow(boss, fight);
  passTime(0.2);
  const healthBefore = boss.health;
  hitExactly(boss, 500);
  assert.equal(boss.health, healthBefore);

  passTimeUntil(() => findHoles().length > 0);
  assert.equal(boss.isBuried, false);
  assert.ok(run.hitsTaken['drill burst'] > 0, 'the player stood still');
  passTime(0.5);
  const [hole] = findHoles();
  assert.ok(Math.hypot(run.hero.x - hole.x, run.hero.y - hole.y) >= HOLE_RADIUS);
});

test('a charge over a hole traps him, puts out his lamp, and uses up the hole', () => {
  const { run, arena, fight, boss } = startTestFight();
  boss.x = arena.x - 300;
  boss.y = arena.y;
  run.hero.x = arena.x + 300;
  run.hero.y = arena.y;
  openHole({ x: arena.x, y: arena.y + 10 });
  FOREMAN_ATTACKS.charge(boss, fight);
  passTimeUntil(() => fight.state === 'crash');
  assert.ok(fight.lampOffSeconds! > 0);
  passTime(TICK_SECONDS);

  const healthBefore = boss.health;
  hitExactly(boss, 100);
  assert.equal(healthBefore - boss.health, 100 * FOREMAN.crashDamageMultiplier);
  passTimeUntil(() => fight.state !== 'crash');
  assert.equal(findHoles().length, 0);
});

test('his lamp protects him until a blast of powder puts it out, and then burns again', () => {
  const fightData = startTestFight();
  const { fight, boss } = fightData;
  keepBusy(fightData);
  const damageDone = () => {
    passTime(TICK_SECONDS);
    const healthBefore = boss.health;
    hitExactly(boss, 100);
    return Math.round(healthBefore - boss.health);
  };
  assert.equal(damageDone(), 1);
  assert.equal(boss.flashSeconds, 0, 'he does not look hurt');
  shakeLamp(boss.x + LAMPLIGHT_RADIUS + 5, boss.y);
  assert.equal(damageDone(), 1, 'that blast was outside his light');
  shakeLamp(boss.x + LAMPLIGHT_RADIUS - 5, boss.y);
  assert.equal(damageDone(), 100);
  passTime(FOREMAN.lampOffAfterBlast);
  assert.equal(fight.lampOffSeconds, 0);
  assert.equal(damageDone(), 1);
});

test('he is protected from the moment he comes out of the ground', () => {
  const { fight, boss } = startTestFight();
  FOREMAN_ATTACKS.burrow(boss, fight);
  passTimeUntil(() => boss.isBuried === true);
  boss.isBuried = false; // before anything else has had time to notice
  const healthBefore = boss.health;
  hitExactly(boss, 100);
  assert.equal(Math.round(healthBefore - boss.health), 1);
});

test('a powder carrier that is killed in his light puts out his lamp as well', () => {
  const fightData = startTestFight();
  const { fight, boss } = fightData;
  keepBusy(fightData);
  kill(spawnEnemy('powderCarrier', boss.x + 150, boss.y));
  passTime(1);
  assert.ok(fight.lampOffSeconds! > 0);
});

test('while his lamp burns, there is always one ironclad powder carrier on its way', () => {
  const fightData = startTestFight();
  const { run, fight, boss } = fightData;
  keepBusy(fightData);
  const findCarriers = () => run.enemies.filter(({ kind }) => kind === 'powderCarrier');
  passTime(2);
  assert.equal(findCarriers().length, 1);
  assert.equal(findCarriers()[0].isIronclad, true);

  run.enemies = [boss];
  fight.lampOffSeconds = 100;
  passTime(5);
  assert.equal(findCarriers().length, 0, 'not while his lamp is out');
});

test('nothing but its own blast can kill an ironclad', () => {
  const fightData = startTestFight();
  const { run, boss } = fightData;
  keepBusy(fightData);
  const ironclad = spawnEnemy('powderCarrier', boss.x + 60, boss.y, { isIronclad: true });
  hitExactly(ironclad, 1e9);
  explode(ironclad.x, ironclad.y, 200, 1e9, '#fff', { stunSeconds: 5 });
  assert.ok(!ironclad.isDead);
  assert.equal(ironclad.stunSeconds, 0);
  assert.deepEqual(
    findNearestEnemies(ironclad.x, ironclad.y, 30).includes(ironclad),
    false,
    'attacks do not waste a shot on it',
  );
  run.hero.x = boss.x + 90;
  run.hero.y = boss.y;
  passTimeUntil(() => ironclad.isDead === true);
});

test('an ironclad leaps even if it is already right beside the player', () => {
  const fightData = startTestFight();
  const { run, fight, boss } = fightData;
  keepBusy(fightData);
  run.hero.x = boss.x + 120;
  run.hero.y = boss.y;
  spawnEnemy('powderCarrier', run.hero.x + 25, run.hero.y, { isIronclad: true });
  passTimeUntil(() => fight.lampOffSeconds! > 0, 4);
});

test('a powder carrier that leaps at the player puts out his lamp if he is close', () => {
  const fightData = startTestFight();
  const { run, fight, boss } = fightData;
  keepBusy(fightData);
  run.hero.x = boss.x + 90;
  run.hero.y = boss.y;
  spawnEnemy('powderCarrier', boss.x + 280, boss.y, { abilityCooldown: 0 });
  passTimeUntil(() => fight.lampOffSeconds! > 0, 3);
});

describe('the floor', () => {
  test('gets smaller with every phase, after a warning', () => {
    const { run, arena, fight, boss } = startTestFight();
    for (const phase of [1, 2]) {
      const previousRadius = arena.radius;
      run.hero.x = arena.x + previousRadius - 30;
      run.hero.y = arena.y;
      const straggler = spawnEnemy('grunt', arena.x, arena.y - previousRadius + 30, { speed: 0 });
      hitExactly(boss, 1e9);
      passTime(0.5);
      assert.equal(fight.phase, phase);
      keepBusy({ run, arena, fight, boss });
      run.enemies = [boss, straggler]; // without the helpers he called
      assert.ok(run.hero.x > arena.x + arena.radius, 'the ring is still there');
      run.hitsTaken = {};
      passTimeUntil(() => fight.collapse === null);
      passTime(TICK_SECONDS);
      assert.ok(run.hitsTaken['falling floor'] > 0);
      assert.equal(arena.radius, FOREMAN.arenaRadii[phase]);
      assert.equal(straggler.isDead, true);
      assert.ok(run.hero.x <= arena.x + arena.radius, 'the player is back on the floor');
      run.enemies = [boss];
    }
  });

  test('never leaves the player outside the arena when it falls', () => {
    for (let direction = 0; direction < 16; direction++) {
      const fightData = startTestFight();
      const { run, arena, fight, boss } = fightData;
      hitExactly(boss, 1e9);
      passTime(0.2);
      keepBusy(fightData);
      const angle = (direction / 16) * Math.PI * 2;
      run.hero.x = arena.x + Math.cos(angle) * 520;
      run.hero.y = arena.y + Math.sin(angle) * 520;
      passTimeUntil(() => fight.collapse === null);
      passTime(0.2);
      const distance = Math.hypot(run.hero.x - arena.x, run.hero.y - arena.y);
      assert.ok(distance < arena.radius, `${distance} from the middle, at ${angle}`);
    }
  });

  test('always leaves a way around the holes', () => {
    withSeed(5, () => {
      for (const radius of FOREMAN.arenaRadii) {
        const { run, arena } = startTestFight();
        arena.radius = radius;
        repeat(60, () => {
          const angle = Math.random() * 7;
          const distance = Math.random() * radius;
          const x = arena.x + Math.cos(angle) * distance;
          openHole({ x, y: arena.y + Math.sin(angle) * distance });
        });
        assert.ok(findHoles().length > 1);
        const isFree = (x: number, y: number) =>
          findHoles().every((hole) => Math.hypot(hole.x - x, hole.y - y) > HOLE_RADIUS + 40);
        const heroSpot = Array.from(run.map.walkable, (_, cell) => cellCenter(run.map, cell)).find(
          ([x, y]) => Math.hypot(x - arena.x, y - arena.y) < radius - 60 && isFree(x, y),
        )!;
        [run.hero.x, run.hero.y] = heroSpot;
        updatePathfinding();
        for (let cell = 0; cell < run.map.walkable.length; cell++) {
          const [x, y] = cellCenter(run.map, cell);
          const isInside = Math.hypot(x - arena.x, y - arena.y) < radius - 60;
          if (isInside && isCellOpen(cell) && isFree(x, y)) {
            assert.ok(run.map.stepsToHero[cellAt(x, y)] >= 0, `nothing leads to ${x}, ${y}`);
          }
        }
      }
    });
  });

  test('only a dodge gets the player over a hole', () => {
    const fightData = startTestFight();
    const { run, arena } = fightData;
    keepBusy(fightData);
    fightData.boss.x = arena.x - 300;
    openHole({ x: arena.x, y: arena.y + 200 });
    const crossHole = (dodges: boolean) => {
      run.hero.x = arena.x - 85;
      run.hero.y = arena.y + 200;
      run.hero.dodgesReady = 1;
      // to the right on the ground
      input.x = 0.7071;
      input.y = 0.35355;
      if (dodges) {
        assert.ok(startDodge());
      }
      passTime(0.25);
      input.x = 0;
      input.y = 0;
      return run.hero.x > arena.x;
    };
    assert.equal(crossHole(false), false);
    assert.equal(crossHole(true), true);
  });
});

test('nothing stays behind when he falls, and the way out is clear', () => {
  for (const attack of ['burrow', 'charge', 'rocks'] as const) {
    const { run, arena, fight, boss } = startTestFight();
    openHole({ x: arena.x, y: arena.y });
    FOREMAN_ATTACKS[attack](boss, fight);
    passTime(1);
    fight.phase = 2; // so that the next hit can kill him
    boss.isBuried = false;
    fight.lampOffSeconds = 100;
    kill(boss);
    passTime(TICK_SECONDS);
    assert.equal(fight.isWon, true, attack);
    assert.equal(findHoles().length, 0);
    assert.equal(boss.leap, null);
    assert.equal(fight.chargeAngle, null);
    assert.deepEqual([...fight.hazards, ...run.telegraphs], []);
  }
});

test('beating him is remembered, and the result is honest about the reward', () => {
  const { boss, fight } = startTestFight();
  while (!fight.isWon) {
    boss.isBuried = false;
    fight.lampOffSeconds = 100;
    kill(boss);
    passTime(0.5);
  }
  assert.equal(bank.actsBeaten, 2);
  finishRun('won');
  assert.match(dialogElement.innerHTML, /The Foreman fell in/);
  assert.match(dialogElement.innerHTML, /still being built/);
});

test('the bot can finish the fight', () => {
  const options = { act: MINES, startsAtBoss: true, damageForgiven: 0.8 };
  const run = withSeed(3, () => playRun(options));
  assert.ok(run.isFinished);
  assert.ok(run.bossFight);
});
