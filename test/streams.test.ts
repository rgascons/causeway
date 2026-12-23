/** The molten metal of the smelter. */
import { passTime, startTestRun, withSeed } from './helpers.ts';
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { BOSSES } from '../src/data/boss.ts';
import { TILESETS } from '../src/data/tiles.ts';
import { spawnEnemy } from '../src/enemies/spawn.ts';
import { enterStage } from '../src/game/run.ts';
import type { MoltenStream, RunState } from '../src/types/index.ts';
import { generateMap } from '../src/world/map.ts';
import { distanceToStream, STREAM_CYCLE_SECONDS, streamState } from '../src/world/streams.ts';

/** A run in the smelter, with the player far away from everything. */
function startInSmelter() {
  const run = startTestRun({ act: 2 });
  enterStage(0, { tile: 'smelter' });
  run.dialogActions = null;
  run.startingPicks = 0;
  run.powers = {};
  run.enemies = [];
  run.reserves = 0;
  run.roamingPacksLeft = 0;
  return run;
}

function middleOf({ startX, startY, endX, endY }: MoltenStream) {
  return { x: (startX + endX) / 2, y: (startY + endY) / 2 };
}

/** Shifts the rhythm of a stream so that it is just beginning this phase. */
function setPhase(run: RunState, stream: MoltenStream, phase: string) {
  for (let offset = 0; offset < STREAM_CYCLE_SECONDS; offset += 0.05) {
    stream.offsetSeconds = STREAM_CYCLE_SECONDS * 1000 - run.time + offset;
    if (streamState(stream).phase === phase && streamState(stream).fraction < 0.1) {
      return;
    }
  }
  assert.fail(`never ${phase}`);
}

test('streams only run in the smelter, away from the start, gates, shrines and the arena', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const boss = seed % 2 ? BOSSES.foreman : undefined;
    const map = withSeed(seed, () => generateMap(false, TILESETS.smelter, boss));
    assert.ok(map.streams.length >= 13);
    for (const stream of map.streams) {
      assert.ok(distanceToStream(stream, { x: 0, y: 0 }) > 300, 'the start');
      for (const gate of map.gates) {
        assert.ok(distanceToStream(stream, { x: gate.guardX, y: gate.guardY }) > 150, 'a gate');
      }
      for (const shrine of map.shrines) {
        assert.ok(distanceToStream(stream, shrine) > 70, 'a shrine');
      }
      if (map.arena) {
        assert.ok(distanceToStream(stream, map.arena) > map.arena.radius, 'the arena');
      }
    }
  }
  assert.equal(generateMap(false, TILESETS.mine).streams.length, 0);
});

describe('a stream', () => {
  test('burns the player only while it flows, after a warning', () => {
    const run = startInSmelter();
    const [stream] = run.map.streams;
    Object.assign(run.hero, middleOf(stream));
    for (const phase of ['dry', 'warning']) {
      setPhase(run, stream, phase);
      passTime(0.8);
      assert.equal(run.hitsTaken['molten metal'], undefined, phase);
    }
    setPhase(run, stream, 'flowing');
    passTime(0.2);
    assert.equal(run.hitsTaken['molten metal'], 1);
  });

  test('burns monsters that follow the player into it', () => {
    const run = startInSmelter();
    const [stream] = run.map.streams;
    Object.assign(run.hero, { x: 0, y: 0 });
    const { x, y } = middleOf(stream);
    const inside = spawnEnemy('grunt', x, y, { speed: 0 });
    const outside = spawnEnemy('grunt', x + 160, y - 160, { speed: 0 });
    setPhase(run, stream, 'flowing');
    passTime(1.2);
    assert.equal(inside.isDead, true);
    assert.equal(outside.health, outside.maxHealth);
  });

  test('gives enough time to cross it', () => {
    const run = startInSmelter();
    const [stream] = run.map.streams;
    setPhase(run, stream, 'dry');
    let drySeconds = 0;
    while (streamState(stream).phase !== 'flowing') {
      passTime(0.1);
      drySeconds += 0.1;
    }
    assert.ok(drySeconds > 4, `${drySeconds} seconds`);
  });
});
