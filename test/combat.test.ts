/** Damage in both directions, healing, dodging, and what dying costs. */
import { kill, startTestRun, withFixedRandom } from './helpers.ts';
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { spawnEnemy, spawnPack } from '../src/enemies/spawn.ts';
import { damageEnemy, damageHero } from '../src/game/combat.ts';
import { startDodge } from '../src/game/dodge.ts';
import { healWithText } from '../src/game/healing.ts';
import { recalculateTotals } from '../src/game/totals.ts';
import { TICK_SECONDS, updateGame } from '../src/game/update.ts';
import { bank } from '../src/save/bank.ts';
import { TUNING } from '../src/tuning.ts';

const DEADLY_DAMAGE = 9999;

function assertClose(actual: number, expected: number, message?: string) {
  assert.ok(Math.abs(actual - expected) < 1e-9, message ?? `${actual} should be ${expected}`);
}

describe('hitting monsters', () => {
  test('damage bonuses and critical hits add up', () => {
    const run = startTestRun();
    const enemy = spawnEnemy('brute', 100, 0);
    enemy.maxHealth = 1000;
    enemy.health = 1000;
    run.totals.damage = 1.5;

    run.totals.criticalChance = 0;
    withFixedRandom(0.5, () => damageEnemy(enemy, 10, { source: 'bolt' }));
    assertClose(enemy.health, 985);

    run.totals.criticalChance = 1;
    withFixedRandom(0.5, () => damageEnemy(enemy, 10, { source: 'bolt' }));
    assertClose(enemy.health, 955, 'a critical hit does double damage');
    assertClose(run.damageDealt.bolt, 45, 'the run log knows what did it');
  });

  test('a kill counts only the health that was left, and drops XP', () => {
    const run = startTestRun();
    const enemy = spawnEnemy('grunt', 100, 0);
    enemy.health = 5;
    damageEnemy(enemy, 500, { source: 'bolt', isRaw: true, ignoresBonuses: true });
    assert.equal(enemy.isDead, true);
    assert.equal(run.kills, 1);
    assert.equal(run.damageDealt.bolt, 5);
    assert.equal(run.drops[0].kind, 'xp');
  });

  test("the last of a gate's guards opens it, and grants a level and gold", () => {
    const run = startTestRun();
    const gate = run.map.gates[0];
    const startLevel = run.level;
    const pack = spawnPack('blue', gate.guardX, gate.guardY, {
      modifierCount: 1,
      gate,
      healthLevel: 1,
    });
    const [lastGuard, ...otherGuards] = run.enemies.filter((enemy) => enemy.pack === pack);
    assert.equal(otherGuards.length, 3);

    otherGuards.forEach(kill);
    assert.equal(gate.isOpen, false);

    kill(lastGuard);
    assert.equal(gate.isOpen, true);
    assert.equal(run.level, startLevel + 1);
    assert.ok(run.drops.some(({ kind }) => kind === 'gold'));
  });
});

describe('being hit', () => {
  test('armor takes a fixed amount off, but every hit does at least 1', () => {
    const run = startTestRun();
    run.totals.armor = 2;
    damageHero(10, 'large');
    assertClose(run.damageTaken.large, 10 * TUNING.playerDamageMultiplier - 2);

    run.hero.invulnerableSeconds = 0;
    damageHero(1, 'tiny');
    assert.equal(run.damageTaken.tiny, 1);
  });

  test('a hit is followed by a moment of safety', () => {
    const run = startTestRun();
    assert.equal(damageHero(5, 'first'), true);
    assert.equal(damageHero(5, 'second'), false);
    assert.equal(run.damageTaken.second, undefined);
  });

  test('healing stops at full health, and Withering halves it', () => {
    const { hero, route, totals } = startTestRun();
    hero.health = 50;
    healWithText(20, 'item');
    assert.equal(hero.health, 70);

    route.curse = 'wither';
    healWithText(20, 'item');
    assert.equal(hero.health, 80);

    healWithText(9999, 'item');
    assert.equal(hero.health, totals.maxHealth);
  });
});

describe('dodging', () => {
  test('nothing hurts during a dodge, and an avoided attack counts once', () => {
    const run = startTestRun();
    const healthBefore = run.hero.health;
    run.hero.dodgesReady = 1;
    assert.equal(startDodge(), true);
    assert.equal(damageHero(50, 'boss slam'), false);
    assert.equal(damageHero(50, 'boss slam'), false);
    assert.equal(run.hero.health, healthBefore);
    assert.deepEqual(run.attacksDodged, { 'boss slam': 1 });
  });

  test('dodges run out and come back, and nobody has more than two', () => {
    const run = startTestRun();
    run.stats.dodge = 1;
    run.items.ring = {
      slot: 'ring',
      isRare: true,
      name: 'Fleet ring',
      bonuses: {},
      effect: 'fleet',
      strength: 1,
    };
    recalculateTotals();
    assert.equal(run.totals.maxDodges, 2, 'the stat and the item together still give two');

    updateGame(TICK_SECONDS);
    const results = [1, 2, 3].map(() => {
      const hasDodged = startDodge();
      run.hero.dashSeconds = 0;
      return hasDodged;
    });
    assert.deepEqual(results, [true, true, false]);

    for (let time = 0; time < TUNING.dodgeCooldown + 0.1; time += TICK_SECONDS) {
      run.hero.invulnerableSeconds = 9;
      updateGame(TICK_SECONDS);
    }
    assert.equal(run.hero.dodgesReady, 1);
  });
});

describe('dying', () => {
  test('banks half of the gold', () => {
    const run = startTestRun();
    run.gold = 1001;
    damageHero(DEADLY_DAMAGE, 'grunt');
    assert.equal(run.isOver, true);
    assert.equal(run.record.result, 'died');
    assert.equal(run.record.killedBy, 'grunt');
    assert.equal(bank.gold, 500);
  });

  test('Second wind prevents it once per run', () => {
    const run = startTestRun({ upgrades: { secondWind: 1 } });
    damageHero(DEADLY_DAMAGE, 'grunt');
    assert.equal(run.isOver, false);
    assert.equal(run.hero.health, run.totals.maxHealth / 2);

    run.hero.invulnerableSeconds = 0;
    damageHero(DEADLY_DAMAGE, 'grunt');
    assert.equal(run.isOver, true);
  });
});
