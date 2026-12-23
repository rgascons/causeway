/** Act 2: how it is chosen, how long it is, and its four monsters. */
import { hitExactly, kill, passTime, startTestRun } from './helpers.ts';
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { ACTS, campStageOf, lastStageOf } from '../src/data/acts.ts';
import { LAMPLIGHT_DAMAGE_SHARE, updateLamplight } from '../src/enemies/lamplight.ts';
import { spawnEnemy } from '../src/enemies/spawn.ts';
import { damageEnemy } from '../src/game/combat.ts';
import { completeStage, enterStage } from '../src/game/run.ts';
import { state } from '../src/game/state.ts';
import { TICK_SECONDS, updateGame } from '../src/game/update.ts';
import { openNewRun } from '../src/ui/acts.ts';
import { acceptInputAfter, chooseAction, dialogElement } from '../src/ui/dialog.ts';

const MINES = 2;
const MINERS = ['digger', 'shieldbearer', 'lampkeeper', 'powderCarrier'];

function press(key: string) {
  acceptInputAfter(-1);
  chooseAction(key);
}

/** A run in the mines without any powers, so that only the test itself hurts monsters. */
function startInMines() {
  const run = startTestRun({ act: MINES });
  run.powers = {};
  run.reserves = 0;
  run.roamingPacksLeft = 0;
  return run;
}

describe('choosing an act', () => {
  test('is only offered once the first boss has been defeated', () => {
    startTestRun({ actsBeaten: 0 });
    openNewRun();
    assert.match(dialogElement.innerHTML, /Who crosses/);

    startTestRun({ actsBeaten: 1 });
    openNewRun();
    assert.match(dialogElement.innerHTML, /The mines/);
  });

  test('starts a run there', () => {
    startTestRun({ actsBeaten: 1 });
    openNewRun();
    press('2');
    press('1');
    assert.equal(state.act, MINES);
    assert.equal(state.route.tile, 'mine');
  });
});

test('the camp comes after map 2, and the last map can be finished without a boss', () => {
  const run = startInMines();
  const act = ACTS[MINES - 1];
  assert.equal(campStageOf(act), 2);
  enterStage(campStageOf(act));
  assert.equal(run.map.isCamp, true);

  enterStage(lastStageOf(act), { tile: 'mine' });
  assert.equal(run.map.arena, undefined);
  completeStage();
  assert.equal(run.record.result, 'won');
  assert.match(dialogElement.innerHTML, /still to come/);
});

test('each act has its own monsters', () => {
  const kindsIn = (act: number) => {
    startTestRun({ act });
    const kinds = new Set<string>();
    for (let visit = 0; visit < 12; visit++) {
      enterStage(1, { tile: ACTS[act - 1].tiles[0] });
      state.enemies.forEach(({ kind }) => kinds.add(kind));
    }
    return kinds;
  };
  const causeway = kindsIn(1);
  const mines = kindsIn(MINES);
  for (const kind of MINERS) {
    assert.ok(!causeway.has(kind), `${kind} on the causeway`);
    assert.ok(mines.has(kind), `no ${kind} in the mines`);
  }
});

test('a digger cannot be hit under the ground, and hurts whoever stands still when it comes up', () => {
  const run = startInMines();
  const digger = spawnEnemy('digger', 180, 0, { abilityCooldown: 0 });
  updateGame(TICK_SECONDS);
  assert.equal(digger.isBuried, true);
  hitExactly(digger, 9999);
  assert.ok(!digger.isDead);

  passTime(3);
  assert.ok(run.hitsTaken['digger burst'] > 0);
  assert.equal(digger.isBuried, false);
  kill(digger);
  assert.equal(digger.isDead, true);
});

test('a shield blocks hits from the front until it breaks, and none from behind', () => {
  startInMines();
  const bearer = spawnEnemy('shieldbearer', 100, 0); // the player is at 0, 0
  bearer.maxHealth = 100;
  bearer.health = 100;
  const hit = (damage: number, x: number) => {
    damageEnemy(bearer, damage, { isRaw: true, ignoresBonuses: true, origin: { x, y: 0 } });
  };
  hit(10, 0);
  assert.equal(bearer.health, 100, 'from the front');
  hit(10, 200);
  assert.equal(bearer.health, 90, 'from behind');
  hitExactly(bearer, 10);
  assert.equal(bearer.health, 80, 'from no direction, such as smoke');

  hit(500, 0);
  assert.equal(bearer.shield, undefined);
  assert.ok(bearer.stunSeconds > 0);
  hit(10, 0);
  assert.equal(bearer.health, 70, 'without a shield');
});

test('a lampkeeper protects the others, but not itself', () => {
  startInMines();
  const lampkeeper = spawnEnemy('lampkeeper', 200, 0);
  const near = spawnEnemy('brute', 260, 0);
  const far = spawnEnemy('brute', 900, 0);
  const damageDone = (enemy: typeof near) => {
    const healthBefore = enemy.health;
    hitExactly(enemy, 10);
    return Number((healthBefore - enemy.health).toFixed(6));
  };
  updateLamplight();
  assert.equal(damageDone(near), 10 * LAMPLIGHT_DAMAGE_SHARE);
  assert.equal(damageDone(far), 10);
  assert.equal(damageDone(lampkeeper), 10);

  kill(lampkeeper);
  updateLamplight();
  assert.equal(damageDone(near), 10);
});

test('a powder carrier leaps at the player, and blows up everyone where it lands', () => {
  const run = startInMines();
  const carrier = spawnEnemy('powderCarrier', 200, 0, { abilityCooldown: 0 });
  const grunt = spawnEnemy('grunt', 60, 40, { speed: 0 });
  passTime(1.5);
  assert.equal(carrier.isDead, true);
  assert.equal(run.hitsTaken['powder blast'], 1);
  assert.equal(grunt.isDead, true);
});

test('a powder carrier that is killed first only goes off with a small pop', () => {
  const run = startInMines();
  const carrier = spawnEnemy('powderCarrier', 200, 0, { speed: 0 });
  const grunt = spawnEnemy('grunt', 230, 0, { speed: 0 });
  kill(carrier);
  passTime(1);
  assert.ok(grunt.health < grunt.maxHealth);
  assert.ok(!grunt.isDead);
  assert.equal(run.hitsTaken['powder blast'], undefined, 'the player stood far enough away');
});
