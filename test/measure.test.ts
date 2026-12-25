/** The tools that measure balance. What they find is not checked, only that they count right. */
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { BossFight, Obstacle } from '../src/types/index.ts';
import { UPGRADES } from '../src/data/upgrades.ts';
import { LampWatcher } from '../tools/bot/lamp-watcher.ts';
import { ALL_UPGRADES } from '../tools/bot/players.ts';
import { playSetups } from '../tools/bot/pool.ts';
import { addTallies, describeTally, formatTable, shareOf } from '../tools/report.ts';

test('bots play in other processes, and their results come back by setup', async () => {
  const setups = { alone: { powers: { bells: 5 } }, other: { powers: { bolt: 5 } } };
  const results = await playSetups('testPowers', setups, 0);
  assert.deepEqual(Object.keys(results), Object.keys(setups));
  assert.ok(results.alone[0].kills > 0);
  assert.ok(results.alone[0].damageDealt.bells > 0);
});

test('a player with all upgrades has every rank there is', () => {
  for (const [id, { maxRank }] of Object.entries(UPGRADES)) {
    assert.equal(ALL_UPGRADES[id as keyof typeof UPGRADES], maxRank);
  }
});

test('the lamp is watched: how long it is out, and what put it out', () => {
  const lamp = new LampWatcher();
  const look = (time: number, lampOffSeconds: number, trap: Obstacle | null = null) =>
    lamp.look({ startedAt: 10, lampOffSeconds, trap } as BossFight, time, 1);
  look(11, 0);
  look(12, 2);
  look(13, 1);
  look(14, 0);
  look(15, 2, {} as Obstacle);
  assert.equal(lamp.secondsOut, 3);
  assert.equal(lamp.firstOutAt, 2);
  assert.deepEqual([lamp.blastCount, lamp.fallCount], [1, 1]);
});

describe('reports', () => {
  test('add up tallies and name the biggest parts', () => {
    const total = addTallies([
      { bolt: 10, bells: 50 },
      { bolt: 20, frost: 20 },
    ]);
    assert.deepEqual(total, { bolt: 30, bells: 50, frost: 20 });
    assert.equal(describeTally(total, 2), 'bells 50%, bolt 30%');
  });

  test('line up the columns of a table', () => {
    const table = formatTable([
      { class: 'reaper', won: '5%' },
      { class: 'winterling', won: '100%' },
    ]);
    assert.equal(table, '  class       won\n  reaper      5%\n  winterling  100%');
  });

  test('leave out a share of nothing', () => {
    assert.equal(
      shareOf([], () => true),
      '',
    );
    assert.equal(
      shareOf([1, 2], (value) => value > 1),
      '50%',
    );
  });
});
