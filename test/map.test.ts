/** Maps are random, so these check many of them: the player must always be able to get through. */
import { startTestRun, withSeed } from './helpers.ts';
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { ACTS, campStageOf } from '../src/data/acts.ts';
import { BOSSES } from '../src/data/boss.ts';
import { MAP_TILE_IDS, TILESETS } from '../src/data/tiles.ts';
import type { GameMap, Point } from '../src/types/index.ts';
import { distanceToGround } from '../src/world/geometry.ts';
import { CELL_SIZE, cellAt, isCellOpen } from '../src/world/grid.ts';
import { generateMap } from '../src/world/map.ts';
import { keepOnGround, progressAt } from '../src/world/paths.ts';

function cellOf(map: GameMap, [x, y]: Point) {
  const column = Math.floor((x - map.gridX) / CELL_SIZE);
  const row = Math.floor((y - map.gridY) / CELL_SIZE);
  return row * map.columns + column;
}

function neighborsOf(map: GameMap, cell: number) {
  return [cell + 1, cell - 1, cell + map.columns, cell - map.columns];
}

/** Every cell that can be walked to from the start. */
function findReachableCells(map: GameMap, canPassGates: boolean) {
  const reachable = new Set([cellOf(map, [0, 0])]);
  // cells that are added during the loop are visited as well
  for (const cell of reachable) {
    for (const neighbor of neighborsOf(map, cell)) {
      const isBlocked = !canPassGates && map.gateInCell[neighbor] >= 0;
      if (map.walkable[neighbor] && !isBlocked) {
        reachable.add(neighbor);
      }
    }
  }
  return reachable;
}

for (const tile of MAP_TILE_IDS) {
  describe(`${tile} maps`, () => {
    test('gates, shrines and the exit can all be reached', () => {
      for (let seed = 1; seed <= 12; seed++) {
        const boss = [undefined, BOSSES.bellringer, BOSSES.foreman][seed % 3];
        const map = withSeed(seed, () => generateMap(false, TILESETS[tile], boss));
        const reachable = findReachableCells(map, true);
        const places: Point[] = [
          ...map.gates.map((gate): Point => [gate.guardX, gate.guardY]),
          ...map.shrines.map((shrine): Point => [shrine.x, shrine.y]),
          map.exit,
        ];
        assert.equal(map.gates.length, 4);
        for (const place of places) {
          const cell = cellOf(map, place);
          const isReachable = [cell, ...neighborsOf(map, cell)].some((candidate) =>
            reachable.has(candidate),
          );
          assert.ok(isReachable, `seed ${seed}: nothing leads to ${place.join(', ')}`);
        }
      }
    });

    test('gates come one after another', () => {
      const map = withSeed(1, () => generateMap(false, TILESETS[tile]));
      const distances = map.gates.map((gate) => gate.distanceAlongPath);
      assert.deepEqual(
        distances,
        distances.toSorted((first, second) => first - second),
      );
    });

    test('a closed gate cannot be walked around', () => {
      for (let seed = 1; seed <= 8; seed++) {
        const map = withSeed(seed, () => generateMap(false, TILESETS[tile]));
        const reachable = findReachableCells(map, false);
        const { guardX, guardY } = map.gates[1];
        assert.ok(!reachable.has(cellOf(map, [guardX, guardY])), `seed ${seed}`);
      }
    });
  });
}

test('only the last map has the boss arena, with four columns and an open gate', () => {
  const lastMap = withSeed(3, () => generateMap(false, TILESETS.salt, BOSSES.bellringer));
  assert.ok(lastMap.arena);
  assert.deepEqual([lastMap.arena.x, lastMap.arena.y], lastMap.exit);
  assert.equal(lastMap.obstacles.filter(({ isPillar }) => isPillar).length, 4);
  assert.deepEqual(
    lastMap.gates.map(({ isOpen }) => isOpen),
    [false, false, false, true],
  );

  const otherMap = withSeed(3, () => generateMap(false, TILESETS.salt));
  assert.equal(otherMap.arena, undefined);
});

test('the camp has a pool and a store, and no gates', () => {
  const { map } = startTestRun({ stage: campStageOf(ACTS[0]) });
  assert.deepEqual(
    map.stations!.map(({ kind }) => kind),
    ['pool', 'shop'],
  );
  assert.equal(map.gates.length, 0);
});

test('nobody can leave the path', () => {
  const { map } = startTestRun();
  const body = { x: map.gridX - 500, y: map.gridY - 500 };
  keepOnGround(body, 15);
  assert.ok(distanceToGround(map.ground, body.x, body.y) <= -15 + 1e-6);
});

test('a closed gate pushes everyone back to the side they came from', () => {
  const gate = startTestRun().map.gates[0];
  const body = { x: gate.x - gate.directionX * 5, y: gate.y - gate.directionY * 5 };
  keepOnGround(body, 15);
  const distancePast = (body.x - gate.x) * gate.directionX + (body.y - gate.y) * gate.directionY;
  assert.ok(distancePast <= -34);

  assert.equal(isCellOpen(cellAt(gate.x, gate.y)), false);
  gate.isOpen = true;
  assert.equal(isCellOpen(cellAt(gate.x, gate.y)), true);
});

test('progress runs from 0 at the start to 1 at the exit', () => {
  const { map } = startTestRun();
  const steps = map.corners.map((corner) => progressAt(...corner));
  assert.equal(steps[0], 0);
  assert.ok(Math.abs(steps.at(-1)! - 1) < 1e-9);
  assert.deepEqual(
    steps,
    steps.toSorted((first, second) => first - second),
  );
});
