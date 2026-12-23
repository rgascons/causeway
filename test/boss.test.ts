/** The rules of the first boss fight, and whole runs played by the bot. */
import { hitExactly, kill, passTime, startTestRun, withSeed } from './helpers.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BELLRINGER } from '../src/data/boss.ts';
import { ACTS, lastStageOf } from '../src/data/acts.ts';
import { BELLRINGER_ATTACKS } from '../src/enemies/bellringer.ts';
import { isBossFightActive } from '../src/enemies/boss.ts';
import { TICK_SECONDS } from '../src/game/update.ts';
import { playRun } from '../tools/bot/index.ts';

/** Walks into the arena without any powers, and waits until the boss has landed. */
function startTestFight() {
  const run = startTestRun({ stage: lastStageOf(ACTS[0]) });
  const arena = run.map.arena!;
  run.powers = {};
  run.hero.x = arena.x - 200;
  run.hero.y = arena.y;
  passTime(2);
  const fight = run.bossFight!;
  return { run, arena, fight, boss: fight.boss! };
}

test('the way closes when the player steps in, and opens when the boss falls', () => {
  const { run, fight, boss } = startTestFight();
  const gate = run.map.gates.at(-1)!;
  assert.equal(gate.isOpen, false);
  assert.equal(isBossFightActive(), true);

  while (!fight.isWon) {
    kill(boss);
    passTime(1);
  }
  assert.equal(gate.isOpen, true);
  assert.equal(isBossFightActive(), false);
  const hasSurvivors = run.enemies.some((enemy) => !enemy.isDead);
  assert.equal(hasSurvivors, false, 'the drowned fall with him');
});

test('no hit can skip a phase, and each new phase grants a level', () => {
  const { run, fight, boss } = startTestFight();
  const startLevel = run.level;
  for (const phase of [1, 2]) {
    hitExactly(boss, 1e9);
    assert.ok(boss.health > 0);
    assert.ok(boss.health <= (boss.maxHealth * (3 - phase)) / 3);
    passTime(1);
    assert.equal(fight.phase, phase);
    assert.equal(run.level, startLevel + phase);
  }
  kill(boss);
  assert.equal(fight.isWon, true);
});

test('a charge into a column breaks it, and leaves him stunned and easier to hurt', () => {
  const { run, arena, fight, boss } = startTestFight();
  const column = run.map.obstacles.find(({ isPillar }) => isPillar)!;
  boss.x = arena.x;
  boss.y = arena.y;
  // stand right behind the column
  run.hero.x = column.x + (column.x - arena.x) * 0.4;
  run.hero.y = column.y + (column.y - arena.y) * 0.4;

  BELLRINGER_ATTACKS.charge(boss, fight);
  for (let tick = 0; tick < 240 && fight.state !== 'crash'; tick++) {
    passTime(TICK_SECONDS);
  }
  assert.equal(fight.state, 'crash');
  assert.equal(run.map.obstacles.includes(column), false);

  const healthBefore = boss.health;
  hitExactly(boss, 100);
  assert.equal(healthBefore - boss.health, 100 * BELLRINGER.crashDamageMultiplier);
});

test('every gap in a shockwave can be reached without leaving the arena', () => {
  const { run, arena, fight, boss } = startTestFight();
  const reach = 230;
  const assertReachable = (x: number, y: number, angle: number, what: string) => {
    const distance = Math.hypot(
      x + Math.cos(angle) * reach - arena.x,
      y + Math.sin(angle) * reach - arena.y,
    );
    assert.ok(distance < arena.radius, `${what} is ${Math.round(distance)} from the middle`);
  };

  fight.phase = 2;
  for (let attempt = 0; attempt < 60; attempt++) {
    // all around the arena, and mostly right at its edge
    const heroAngle = attempt * 0.7;
    const heroDistance = attempt % 4 === 0 ? 100 : arena.radius - 25;
    run.hero.x = arena.x + Math.cos(heroAngle) * heroDistance;
    run.hero.y = arena.y + Math.sin(heroAngle) * heroDistance;
    fight.shockwaves = [];
    BELLRINGER_ATTACKS.slam(boss, fight);
    fight.repeatsLeft = 1; // the last slam of a chain sends two waves
    const leap = boss.leap!;
    assertReachable(leap.x, leap.y, leap.gapAngle!, 'the warned gap');

    while (fight.shockwaves.length === 0) {
      passTime(TICK_SECONDS);
    }
    assert.equal(fight.shockwaves.length, 2);
    assert.equal(fight.shockwaves[0].gapAngle, leap.gapAngle, 'the warning is true');
    for (const wave of fight.shockwaves) {
      assertReachable(wave.x, wave.y, wave.gapAngle, 'the gap of a wave');
    }
    boss.leap = null;
  }
});

test('only the last slam of a chain sends more than one shockwave', () => {
  const { fight, boss } = startTestFight();
  fight.phase = 2;
  BELLRINGER_ATTACKS.slam(boss, fight);
  const wavesPerSlam: number[] = [];
  while (fight.state === 'slam') {
    const waveCount = fight.shockwaves.length;
    fight.shockwaves = [];
    if (waveCount > 0) {
      wavesPerSlam.push(waveCount);
    }
    passTime(TICK_SECONDS);
  }
  wavesPerSlam.push(fight.shockwaves.length);
  assert.deepEqual(wavesPerSlam, [1, 1, 2]);
});

test('nothing he was about to do stays on the ground when he falls', () => {
  for (const attack of ['slam', 'charge', 'bells', 'orbs', 'frost'] as const) {
    const { run, fight, boss } = startTestFight();
    fight.phase = 2; // so that the next hit can kill him
    BELLRINGER_ATTACKS[attack](boss, fight);
    passTime(0.3);
    kill(boss);
    assert.equal(fight.isWon, true);
    assert.equal(boss.leap, null, `${attack}: a leap and its safe gap`);
    assert.equal(fight.chargeAngle, null, `${attack}: the lane of a charge`);
    assert.deepEqual([...fight.hazards, ...fight.shockwaves, ...run.telegraphs, ...run.orbs], []);
  }
});

const BOT_RUNS = [
  { name: 'the boss from a distance', options: { startsAtBoss: true } },
  { name: 'the boss up close', options: { startsAtBoss: true, staysClose: true } },
  { name: 'a run from the camp', options: { startsAtCamp: true, dodgeChance: 0.7 } },
  { name: 'a full run', options: { dodgeChance: 0.7 } },
];

BOT_RUNS.forEach(({ name, options }, index) => {
  test(`the bot can finish ${name}`, () => {
    const run = withSeed(index + 1, () => playRun({ damageForgiven: 0.8, ...options }));
    assert.ok(run.isFinished, `stuck on stage ${run.stage}`);
    const numbers = [
      run.seconds,
      run.goldKept,
      run.level,
      ...run.maps.flatMap(({ damageDealt }) => Object.values(damageDealt)),
    ];
    assert.ok(numbers.every(Number.isFinite), 'every result is a real number');
  });
});
