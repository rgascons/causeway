/** What the powers of act 2 do, and their evolutions. */
import { passTime, startTestRun } from './helpers.ts';
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { spawnEnemy } from '../src/enemies/spawn.ts';
import { damageEnemy } from '../src/game/combat.ts';
import { lanternRadius } from '../src/game/lantern.ts';
import { distanceToGround } from '../src/world/geometry.ts';
import type { Enemy, EvolutionId, Powers } from '../src/types/index.ts';

/** A run in the mines with only these powers, and nobody else around. */
function startWith(powers: Powers, evolution?: EvolutionId) {
  const run = startTestRun({ act: 2 });
  run.powers = powers;
  run.reserves = 0;
  run.roamingPacksLeft = 0;
  run.totals.criticalChance = 0;
  if (evolution) {
    run.evolutions[evolution] = true;
  }
  return run;
}

/** A monster that stays where it is and survives everything. */
function spawnTarget(x: number, y = 0): Enemy {
  return spawnEnemy('brute', x, y, { speed: 0, health: 1e6, maxHealth: 1e6, abilityCooldown: 1e6 });
}

function damageTo(enemy: Enemy) {
  return enemy.maxHealth - enemy.health;
}

describe('powder kegs', () => {
  test('wait for a monster to touch them', () => {
    const run = startWith({ kegs: 1 });
    const target = spawnTarget(300);
    passTime(3);
    assert.ok(run.kegs.length > 0);
    assert.equal(damageTo(target), 0);

    target.x = run.kegs[0].x;
    target.y = run.kegs[0].y;
    passTime(0.1);
    assert.ok(damageTo(target) > 0);
  });

  test('are not left behind when nobody is near, and never pile up', () => {
    const run = startWith({ kegs: 8 });
    passTime(5);
    assert.equal(run.kegs.length, 0);
    spawnTarget(400);
    passTime(14);
    assert.equal(run.kegs.length, 12);
  });

  test('go off from afar when they are on fire, and leave more fire, with Chain blast', () => {
    for (const evolution of [undefined, 'burningWake'] as const) {
      const run = startWith({ kegs: 1, burningWake: 5 }, evolution);
      const target = spawnTarget(75);
      run.kegs.push({ x: 0, y: 0, armingSeconds: 0, secondsLeft: 10 });
      run.firePatches.push({ x: 0, y: 0, radius: 30, secondsLeft: 3, isFriendly: true, damage: 0 });
      passTime(0.05);
      const hasBlown = damageTo(target) > 0;
      assert.equal(hasBlown, evolution !== undefined);
      assert.equal(run.firePatches.length, hasBlown ? 6 : 1);
    }
  });
});

describe('pickaxes', () => {
  test('hit once on the way out and once on the way back, and are caught', () => {
    const run = startWith({ pickaxes: 1 });
    const target = spawnTarget(200);
    passTime(0.05);
    run.powers = {}; // no second throw
    assert.equal(run.pickaxes.length, 1);
    const damagePerHit = run.pickaxes[0].damage;
    passTime(0.6);
    const afterFirst = damageTo(target);
    assert.ok(Math.abs(afterFirst / damagePerHit - 1) < 0.11);
    passTime(2);
    assert.ok(Math.abs(damageTo(target) / damagePerHit - 2) < 0.21);
    assert.equal(run.pickaxes.length, 0);
  });

  test('get behind a shield on their way back', () => {
    const run = startWith({ pickaxes: 1 });
    const bearer = spawnEnemy('shieldbearer', 200, 0, { speed: 0, health: 1e6, maxHealth: 1e6 });
    passTime(0.05);
    run.powers = {};
    passTime(0.6);
    assert.equal(damageTo(bearer), 0);
    passTime(2);
    assert.ok(damageTo(bearer) > 0);
  });

  test('stick in the ground and conduct lightning with Lightning rods', () => {
    const run = startWith({ pickaxes: 1, chain: 5 }, 'chain');
    spawnTarget(330);
    const bystander = spawnTarget(170, 45);
    passTime(1.6);
    assert.ok(run.pickaxes.some(({ phase }) => phase === 'stuck'));
    assert.ok(run.damageDealt.rods > 0);
    assert.ok(damageTo(bystander) > 0);
  });

  test('never stick in thin air as rods', () => {
    const run = startWith({ pickaxes: 8, chain: 5 }, 'chain');
    for (let angle = 0; angle < 6; angle++) {
      spawnTarget(Math.cos(angle) * 160, Math.sin(angle) * 160);
    }
    for (let check = 0; check < 40; check++) {
      passTime(0.2);
      for (const { phase, x, y } of run.pickaxes) {
        assert.ok(phase !== 'stuck' || distanceToGround(run.map.ground, x, y) < 0);
      }
    }
    assert.ok(run.damageDealt.rods > 0);
  });
});

describe('the lantern', () => {
  test('makes monsters in its light take more damage from everything', () => {
    const run = startWith({ lantern: 8 });
    const inside = spawnTarget(100);
    const outside = spawnTarget(lanternRadius() + 80);
    const hit = (enemy: Enemy) => {
      const before = enemy.health;
      for (let index = 0; index < 400; index++) {
        damageEnemy(enemy, 10, { source: 'test' });
      }
      return before - enemy.health;
    };
    const ratio = hit(inside) / hit(outside);
    assert.ok(ratio > 1.45 && ratio < 1.53, `${ratio}`);
    run.damageDealt = {};
    passTime(1);
    assert.ok(run.damageDealt.lantern > 0);
  });

  test("sends out Will-o'-wisps that find monsters outside the smoke", () => {
    const run = startWith({ smoke: 5, lantern: 1 }, 'smoke');
    const target = spawnTarget(400);
    passTime(3);
    assert.equal(run.wisps.length, 3);
    assert.ok(damageTo(target) > 0);
    assert.ok(run.damageDealt.wisps > 0);
    assert.equal(run.damageDealt.smoke, undefined);
  });
});
