/** The rules of the boss fight, and whole runs played by the bot. */
import { hitExactly, kill, passTime, startTestRun, withSeed } from './helpers.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BOSS } from '../src/data/boss.ts';
import { LAST_STAGE } from '../src/data/routes.ts';
import { BOSS_ATTACKS } from '../src/enemies/boss-attacks.ts';
import { isBossFightActive } from '../src/enemies/boss.ts';
import { TICK_SECONDS } from '../src/game/update.ts';
import { playRun } from '../tools/bot/index.ts';

/** Walks into the arena without any powers, and waits until the boss has landed. */
function startTestFight() {
  const run = startTestRun({ stage: LAST_STAGE });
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

  BOSS_ATTACKS.charge(boss, fight);
  for (let tick = 0; tick < 240 && fight.state !== 'crash'; tick++) {
    passTime(TICK_SECONDS);
  }
  assert.equal(fight.state, 'crash');
  assert.equal(run.map.obstacles.includes(column), false);

  const healthBefore = boss.health;
  hitExactly(boss, 100);
  assert.equal(healthBefore - boss.health, 100 * BOSS.crashDamageMultiplier);
});

const BOT_RUNS = [
  { name: 'the boss from a distance', options: { startsAtBoss: true } },
  { name: 'the boss up close', options: { startsAtBoss: true, staysClose: true } },
  { name: 'the second half', options: { startsAtCamp: true, dodgeChance: 0.7 } },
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
