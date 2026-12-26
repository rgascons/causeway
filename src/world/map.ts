/**
 * Builds a map: a winding path of capsules with gates, shrines, obstacles and scenery. The camp
 * is a small fixed map, and the act's last map ends in the boss arena.
 */
import type {
  Boss,
  Capsule,
  Decoration,
  GameMap,
  Gate,
  Obstacle,
  Point,
  Position,
  Range,
  Shrine,
  Tileset,
} from '../types/index.ts';
import { clamp, hypot, pickRandom, random, randomBetween, TAU } from '../core/utils.ts';
import { TUNING } from '../tuning.ts';
import { closestPointOnLine, distanceToGround } from './geometry.ts';
import { CELL_SIZE, cellCenter } from './grid.ts';

/** Every path heads this way on the ground, which is to the right on screen. */
const MAIN_DIRECTION = -Math.PI / 4;
const DEFAULT_BEND: Range = [0.5, 0.95];
/** With bends sharper than this, the path turns the other way at every corner. */
const SHARP_BEND = 0.8;
const SEGMENTS_PER_GATE = 3;
/** Where on its segment a gate stands: 0 is the start and 1 the end. */
const GATE_FRACTION = 0.62;
/** How far in front of a gate its guards wait. */
const GUARD_DISTANCE = 190;
const COLUMN_RADIUS = 26;
const STREAM_RADIUS = 36;
/** Between scattered obstacles, so that nobody gets cornered between them. */
const SCATTER_DISTANCE = 170;
const CORNER_MARGIN = 45;
const WIDE_CORNER_MARGIN = 105;
/** The last segment, which has to be longer than the arena at its end is wide. */
const WAY_TO_BOSS_LENGTH = 1140;
/** The angles of the boss arena's columns, compared to the way in. */
const ARENA_COLUMN_ANGLES = [0.25, 0.75, 1.25, 1.75];

const CAMP_PATH: Point[] = [
  [0, 0],
  [330, -330],
  [800, -800],
];
const CAMP_HALF_WIDTH = 195;
const CAMP_CLEARINGS = [150, 350, 150];

/** Builds a map for a tileset. If it has a boss, it ends in his arena. */
export function generateMap(isCamp: boolean, tileset: Tileset, boss?: Boss): GameMap {
  const map = isCamp ? createCampMap() : createPathMap(tileset, boss);
  layGrid(map);
  placeDecorations(map, tileset);
  return map;
}

/** A map with a path and nothing on it. The grid is laid later, when the obstacles are known. */
export function createEmptyMap(corners: Point[], halfWidth: number): GameMap {
  const cornerDistances = [0];
  const ground: Capsule[] = [];
  for (let segment = 0; segment < corners.length - 1; segment++) {
    const [startX, startY] = corners[segment];
    const [endX, endY] = corners[segment + 1];
    ground.push({ startX, startY, endX, endY, radius: halfWidth });
    cornerDistances.push(cornerDistances[segment] + hypot(endX - startX, endY - startY));
  }
  return {
    corners,
    cornerDistances,
    length: cornerDistances.at(-1)!,
    exit: corners.at(-1)!,
    ground,
    gates: [],
    shrines: [],
    obstacles: [],
    streams: [],
    decorations: [],
    gridX: 0,
    gridY: 0,
    columns: 0,
    rows: 0,
    walkable: new Uint8Array(),
    gateInCell: new Int8Array(),
    stepsToHero: new Int16Array(),
    reachableCells: new Int32Array(),
    reachableCount: 0,
  };
}

function circle(x: number, y: number, radius: number): Capsule {
  return { startX: x, startY: y, endX: x, endY: y, radius };
}

function createCampMap(): GameMap {
  const map = createEmptyMap(CAMP_PATH, CAMP_HALF_WIDTH);
  CAMP_PATH.forEach(([x, y], index) => {
    map.ground.push(circle(x, y, CAMP_CLEARINGS[index]));
  });
  map.isCamp = true;
  map.stations = [
    { kind: 'pool', x: 180, y: -375, radius: 78 },
    { kind: 'shop', x: 345, y: -540, radius: 84 },
  ];
  map.obstacles = [
    { x: 425, y: -235, radius: 26, kind: 'fire' },
    { x: 318, y: -578, radius: 40, kind: 'stall' },
    { x: 215, y: -150, radius: 22, kind: 'log' },
    { x: 560, y: -330, radius: 22, kind: 'log' },
  ];
  return map;
}

function createPathMap(tileset: Tileset, boss?: Boss): GameMap {
  const halfWidth = tileset.pathHalfWidth;
  const corners = generateCorners(tileset.bendRange ?? DEFAULT_BEND, boss !== undefined);
  const map = createEmptyMap(corners, halfWidth);
  clearCorners(map, tileset, boss);
  placeGates(map, halfWidth, boss);
  placeShrines(map, halfWidth);
  if (boss) {
    placeArena(map, boss);
  }
  placeObstacles(map, tileset);
  if (tileset.hasColumnRows) {
    placeColumnRows(map);
  }
  if (tileset.obstaclesPerSegment) {
    scatterAlongPath(map, tileset, tileset.obstaclesPerSegment);
  }
  if (tileset.hasStreams) {
    placeStreams(map, halfWidth, boss !== undefined);
  }
  return map;
}

/** The corners of a path that winds left and right around its main direction. */
function generateCorners(bend: Range, isLastMap: boolean): Point[] {
  const corners: Point[] = [[0, 0]];
  const segmentCount = TUNING.segmentsPerMap;
  let side = random() < 0.5 ? 1 : -1;
  for (let segment = 0; segment < segmentCount; segment++) {
    // the way to the boss is long and nearly straight, so his arena never overlaps the path
    const isWayToBoss = isLastMap && segment === segmentCount - 1;
    const turn = isWayToBoss ? 0.2 : randomBetween(...bend);
    const length = isWayToBoss ? WAY_TO_BOSS_LENGTH : randomBetween(820, 960);
    const angle = MAIN_DIRECTION + side * turn;
    const [x, y] = corners[segment];
    corners.push([x + Math.cos(angle) * length, y + Math.sin(angle) * length]);
    const changesSide = segment % 2 === 1 || random() < 0.75 || bend[0] > SHARP_BEND;
    if (changesSide) {
      side = -side;
    }
  }
  return corners;
}

/** Widens the path at its corners, more so at every third one, and most of all for the boss. */
function clearCorners(map: GameMap, tileset: Tileset, boss?: Boss) {
  const lastCorner = map.corners.length - 1;
  map.corners.forEach(([x, y], corner) => {
    const isWide = corner % SEGMENTS_PER_GATE === 0;
    const margin = isWide ? WIDE_CORNER_MARGIN : (tileset.cornerMargin ?? CORNER_MARGIN);
    let radius = tileset.pathHalfWidth + margin;
    if (boss && corner === lastCorner) {
      radius = boss.arenaRadius;
    }
    map.ground.push(circle(x, y, radius));
  });
}

/** Direction, length and distance from the start of one segment of the path. */
function describeSegment(map: GameMap, segment: number) {
  const [startX, startY] = map.corners[segment];
  const [endX, endY] = map.corners[segment + 1];
  const length = hypot(endX - startX, endY - startY);
  return {
    startX,
    startY,
    length,
    directionX: (endX - startX) / length,
    directionY: (endY - startY) / length,
    distance: map.cornerDistances[segment],
  };
}

/** Puts a gate on every third segment. The boss's own gate starts open. */
function placeGates(map: GameMap, halfWidth: number, boss?: Boss) {
  const segmentCount = map.corners.length - 1;
  for (let segment = 2; segment < segmentCount; segment += SEGMENTS_PER_GATE) {
    const gateBoss = segment === segmentCount - 1 ? boss : undefined;
    map.gates.push(createGate(map, segment, map.gates.length, halfWidth, gateBoss));
  }
}

function createGate(
  map: GameMap,
  segment: number,
  index: number,
  halfWidth: number,
  boss?: Boss,
): Gate {
  const { startX, startY, length, directionX, directionY, distance } = describeSegment(
    map,
    segment,
  );
  const isBossGate = boss !== undefined;
  const fraction = boss ? (length - boss.arenaRadius - 45) / length : GATE_FRACTION;
  const guardOffset = length * fraction - GUARD_DISTANCE;
  return {
    x: startX + directionX * length * fraction,
    y: startY + directionY * length * fraction,
    directionX,
    directionY,
    normalX: -directionY,
    normalY: directionX,
    halfWidth: halfWidth + 10,
    isOpen: isBossGate,
    isBossGate,
    raisedAmount: isBossGate ? 0 : 1,
    distanceAlongPath: distance + length * fraction,
    guardX: startX + directionX * guardOffset,
    guardY: startY + directionY * guardOffset,
    index,
  };
}

/** Puts a shrine in a nook on the outside of the bend before each gate. */
function placeShrines(map: GameMap, halfWidth: number) {
  map.gates.forEach((_, gateIndex) => {
    const gateSegment = 2 + gateIndex * SEGMENTS_PER_GATE;
    // the first gate comes soon, so its shrine is right at it
    const corner = gateIndex === 0 ? gateSegment : gateSegment - 1;
    map.shrines.push(createShrine(map, corner, halfWidth));
  });
}

function createShrine(map: GameMap, corner: number, halfWidth: number): Shrine {
  const [x, y] = map.corners[corner];
  const [previousX, previousY] = map.corners[corner - 1];
  const [nextX, nextY] = map.corners[corner + 1];
  let outwardX = x - (previousX + nextX) / 2;
  let outwardY = y - (previousY + nextY) / 2;
  let length = hypot(outwardX, outwardY);
  if (length < 40) {
    // hardly a bend at all: any side will do
    outwardX = -(nextY - y);
    outwardY = nextX - x;
    length = hypot(outwardX, outwardY);
  }
  const shrineX = x + (outwardX / length) * (halfWidth + 275);
  const shrineY = y + (outwardY / length) * (halfWidth + 275);
  map.ground.push(
    { startX: x, startY: y, endX: shrineX, endY: shrineY, radius: 95 },
    circle(shrineX, shrineY, 165),
  );
  return { x: shrineX, y: shrineY, chargeSeconds: 0, isUsed: false };
}

/** The boss arena at the end of the path, which may have columns that he can break. */
function placeArena(map: GameMap, { arenaRadius, columnDistance }: Boss) {
  const [x, y] = map.exit;
  const [previousX, previousY] = map.corners.at(-2)!;
  const wayIn = Math.atan2(y - previousY, x - previousX);
  map.arena = { x, y, radius: arenaRadius };
  if (!columnDistance) {
    return;
  }
  for (const angle of ARENA_COLUMN_ANGLES) {
    map.obstacles.push({
      x: x + Math.cos(wayIn + angle * Math.PI) * columnDistance,
      y: y + Math.sin(wayIn + angle * Math.PI) * columnDistance,
      radius: COLUMN_RADIUS,
      kind: 'column',
      isPillar: true,
    });
  }
}

function isFarFromGates(map: GameMap, x: number, y: number, minDistance: number) {
  return map.gates.every((gate) => hypot(gate.x - x, gate.y - y) > minDistance);
}

function isFarFromObstacles(map: GameMap, x: number, y: number, minDistance: number) {
  return map.obstacles.every((other) => hypot(other.x - x, other.y - y) > minDistance);
}

/** Whether a cell with its middle here is free. Holes are larger than everything else. */
function isClearOfObstacles(map: GameMap, x: number, y: number) {
  return map.obstacles.every((other) => {
    const reach = other.kind === 'hole' ? other.radius + 10 : 36;
    return hypot(other.x - x, other.y - y) > reach;
  });
}

/** Scatters obstacles around the corners, but never where they would block the way. */
function placeObstacles(map: GameMap, tileset: Tileset) {
  const addObstacle = (obstacle: Obstacle) => map.obstacles.push(obstacle);
  for (const [cornerX, cornerY] of map.corners.slice(1, -1)) {
    for (let count = 0; count < tileset.obstaclesPerCorner; count++) {
      const angle = random() * TAU;
      const distance = randomBetween(110, tileset.pathHalfWidth - 5);
      const x = cornerX + Math.cos(angle) * distance;
      const y = cornerY + Math.sin(angle) * distance;
      const leavesShrinesOpen = map.shrines.every((shrine) => {
        const way = closestPointOnLine(cornerX, cornerY, shrine.x, shrine.y, x, y);
        return hypot(way.x - x, way.y - y) > 90;
      });
      if (
        leavesShrinesOpen &&
        isFarFromGates(map, x, y, 260) &&
        isFarFromObstacles(map, x, y, 120)
      ) {
        addObstacle({ x, y, radius: COLUMN_RADIUS, kind: pickRandom(tileset.obstacleKinds) });
      }
    }
  }
}

/** Two rows of columns along the path, as in the nave of a church. */
function placeColumnRows(map: GameMap) {
  for (let segment = 1; segment < map.corners.length - 1; segment++) {
    const [startX, startY] = map.corners[segment];
    const [endX, endY] = map.corners[segment + 1];
    const length = hypot(endX - startX, endY - startY);
    for (const fraction of [0.3, 0.5, 0.7]) {
      for (const side of [-1, 1]) {
        const x = startX + (endX - startX) * fraction - ((endY - startY) / length) * 118 * side;
        const y = startY + (endY - startY) * fraction + ((endX - startX) / length) * 118 * side;
        if (isFarFromGates(map, x, y, 250) && isFarFromObstacles(map, x, y, 110)) {
          map.obstacles.push({ x, y, radius: COLUMN_RADIUS, kind: 'column' });
        }
      }
    }
  }
}

/** Obstacles all over the path and not only at its corners, always with room to pass between. */
function scatterAlongPath(map: GameMap, tileset: Tileset, count: number) {
  for (let segment = 0; segment < map.corners.length - 1; segment++) {
    const { startX, startY, length, directionX, directionY } = describeSegment(map, segment);
    for (let index = 0; index < count; index++) {
      const along = length * randomBetween(segment === 0 ? 0.4 : 0.1, 0.9);
      const across = randomBetween(-1, 1) * (tileset.pathHalfWidth - 35);
      const x = startX + directionX * along - directionY * across;
      const y = startY + directionY * along + directionX * across;
      const isInArena =
        map.arena && hypot(x - map.arena.x, y - map.arena.y) < map.arena.radius + 120;
      if (
        !isInArena &&
        isFarFromGates(map, x, y, 250) &&
        isFarFromObstacles(map, x, y, SCATTER_DISTANCE)
      ) {
        map.obstacles.push({
          x,
          y,
          radius: COLUMN_RADIUS,
          kind: pickRandom(tileset.obstacleKinds),
        });
      }
    }
  }
}

/**
 * Channels for molten metal, straight across the path. Never on a segment with a gate: nobody
 * should have to fight its guards in one.
 */
function placeStreams(map: GameMap, halfWidth: number, hasBoss: boolean) {
  const segmentCount = map.corners.length - 1;
  for (let segment = 0; segment < segmentCount; segment++) {
    const hasGate = segment % SEGMENTS_PER_GATE === SEGMENTS_PER_GATE - 1;
    if (hasGate || (hasBoss && segment === segmentCount - 1)) {
      continue;
    }
    const { startX, startY, length, directionX, directionY } = describeSegment(map, segment);
    for (const fraction of segment === 0 ? [0.62] : [0.38, 0.64]) {
      const x = startX + directionX * length * fraction;
      const y = startY + directionY * length * fraction;
      const reach = halfWidth - STREAM_RADIUS - 10;
      map.streams.push({
        startX: x - directionY * reach,
        startY: y + directionX * reach,
        endX: x + directionY * reach,
        endY: y - directionX * reach,
        radius: STREAM_RADIUS,
        offsetSeconds: randomBetween(0, 10),
        burnCooldown: 0,
      });
    }
  }
}

/** Lays a grid over the finished ground, and notes what is walkable and where the gates are. */
export function layGrid(map: GameMap) {
  let left = Infinity;
  let right = -Infinity;
  let top = Infinity;
  let bottom = -Infinity;
  for (const { startX, startY, endX, endY, radius } of map.ground) {
    left = Math.min(left, startX - radius, endX - radius);
    right = Math.max(right, startX + radius, endX + radius);
    top = Math.min(top, startY - radius, endY - radius);
    bottom = Math.max(bottom, startY + radius, endY + radius);
  }
  map.gridX = left - CELL_SIZE;
  map.gridY = top - CELL_SIZE;
  map.columns = Math.ceil((right - left) / CELL_SIZE) + 3;
  map.rows = Math.ceil((bottom - top) / CELL_SIZE) + 3;

  const cellCount = map.columns * map.rows;
  map.walkable = new Uint8Array(cellCount);
  map.gateInCell = new Int8Array(cellCount).fill(-1);
  map.stepsToHero = new Int16Array(cellCount);
  map.reachableCells = new Int32Array(cellCount);
  for (let cell = 0; cell < cellCount; cell++) {
    const [x, y] = cellCenter(map, cell);
    map.walkable[cell] = isWalkable(map, x, y) ? 1 : 0;
    map.gates.forEach((gate, index) => {
      if (isInGateway(gate, x, y)) {
        map.gateInCell[cell] = index;
      }
    });
  }
}

/** Looks again at which cells near a place can be walked on, after the ground there has changed. */
export function refreshWalkable(map: GameMap, { x, y }: Position, radius: number) {
  for (let cell = 0; cell < map.walkable.length; cell++) {
    const [cellX, cellY] = cellCenter(map, cell);
    if (hypot(cellX - x, cellY - y) < radius) {
      map.walkable[cell] = isWalkable(map, cellX, cellY) ? 1 : 0;
    }
  }
}

/** Whether there is ground here and no obstacle in the way. */
export function isWalkable(map: GameMap, x: number, y: number) {
  return distanceToGround(map.ground, x, y) < -14 && isClearOfObstacles(map, x, y);
}

function isInGateway(gate: Gate, x: number, y: number) {
  const dx = x - gate.x;
  const dy = y - gate.y;
  const across = Math.abs(dx * gate.normalX + dy * gate.normalY);
  const along = Math.abs(dx * gate.directionX + dy * gate.directionY);
  return across < gate.halfWidth + 30 && along < 38;
}

/** Scenery off the path: lily pads, and tall things where they cannot hide the path. */
export function placeDecorations(map: GameMap, tileset: Tileset) {
  const wantedCount = map.isCamp ? 55 : 210;
  for (let attempt = 0; attempt < 1200 && map.decorations.length < wantedCount; attempt++) {
    const [cornerX, cornerY] = pickRandom(map.corners);
    const x = cornerX + randomBetween(-900, 900);
    const y = cornerY + randomBetween(-900, 900);
    const distance = distanceToGround(map.ground, x, y);
    if (distance !== clamp(distance, 45, 520)) {
      continue;
    }
    const isTall = distance > 70 && !wouldHidePath(map, x, y) && random() < 0.4;
    const kind: Decoration['kind'] = isTall ? pickRandom(tileset.sceneryKinds) : 'pad';
    map.decorations.push({ x, y, kind, scale: randomBetween(0.7, 1.3) });
  }
}

/** Tall scenery covers what is behind it on screen, which is up and to the left on the ground. */
function wouldHidePath(map: GameMap, x: number, y: number) {
  return [120, 60].some((offset) => distanceToGround(map.ground, x - offset, y - offset) <= 20);
}
