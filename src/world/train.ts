/**
 * The train: a row of flat wagons that heads up and to the right on screen, which is towards
 * smaller y on the ground. It never moves on the map. Everything beside it moves instead.
 */
import type { Capsule, Decoration, GameMap, Ride, SceneryKind } from '../types/index.ts';
import { clamp, pickRandom, random, randomBetween } from '../core/utils.ts';
import { TILESETS } from '../data/tiles.ts';
import { state } from '../game/state.ts';
import { createEmptyMap, layGrid } from './map.ts';
import { moveTunnel } from './tunnel.ts';

/** Map units per second. Beams come closer at this speed, so it is also how hard they are. */
export const TRAIN_SPEED = 460;
export const TRAIN_HALF_WIDTH = 160;
export const WAGON_COUNT = 3;
export const WAGON_LENGTH = 440;
/** Between two wagons. A narrower plate covers it. */
const WAGON_GAP = 26;
export const TRAIN_HALF_LENGTH = (WAGON_COUNT * WAGON_LENGTH + (WAGON_COUNT - 1) * WAGON_GAP) / 2;

/** Every wagon is made of lanes side by side, which gives it straight edges and round corners. */
const LANES = [-90, -30, 30, 90];
const LANE_RADIUS = TRAIN_HALF_WIDTH - 90;
const PLATE_LANES = [-45, 45];

/** Scenery that is this far behind comes back in front. */
const SCENERY_REACH = 1500;
const SCENERY_COUNT = 110;
const TALL_SHARE = 0.45;

/** The middle of the gap behind each wagon but the last, from front to back. */
export const WAGON_GAPS = Array.from(
  { length: WAGON_COUNT - 1 },
  (_, index) => -TRAIN_HALF_LENGTH + (index + 1) * WAGON_LENGTH + index * WAGON_GAP + WAGON_GAP / 2,
);

function lane(x: number, startY: number, endY: number): Capsule {
  return { startX: x, startY, endX: x, endY, radius: LANE_RADIUS };
}

/** Each wagon, together with the plate that connects it to the one before. */
const WAGONS: Capsule[][] = Array.from({ length: WAGON_COUNT }, (_, index) => {
  const front = -TRAIN_HALF_LENGTH + index * (WAGON_LENGTH + WAGON_GAP);
  const floor = LANES.map((x) => lane(x, front + LANE_RADIUS, front + WAGON_LENGTH - LANE_RADIUS));
  if (index === 0) {
    return floor;
  }
  const gap = WAGON_GAPS[index - 1];
  const plate = PLATE_LANES.map((x) => lane(x, gap - LANE_RADIUS, gap + LANE_RADIUS));
  return [...floor, ...plate];
});

/** The ground of one wagon, counted from the front. */
export function wagonGround(index: number) {
  return WAGONS[index];
}

/** Where the train ends, which changes when it loses a wagon. */
export function trainRear({ wagonCount }: Ride) {
  return -TRAIN_HALF_LENGTH + wagonCount * WAGON_LENGTH + (wagonCount - 1) * WAGON_GAP;
}

/** Keeps a place this far away from both ends of the train. */
export function clampToTrain(y: number, margin: number) {
  return clamp(y, -TRAIN_HALF_LENGTH + margin, trainRear(state.ride!) - margin);
}

/** Tall things only stand where they cannot hide the train, which is farther away on one side. */
function placeScenery(y: number): Decoration {
  const isTall = random() < TALL_SHARE;
  const isBehind = random() < 0.5;
  // on the far side it only has to leave room for the second track
  const nearestInFront = isTall ? 420 : 240;
  const nearest = isBehind ? 580 : nearestInFront;
  const distance = randomBetween(nearest, 1000);
  const kind: SceneryKind | 'pad' = isTall ? pickRandom(TILESETS.train.sceneryKinds) : 'pad';
  return { x: isBehind ? -distance : distance, y, kind, scale: randomBetween(0.7, 1.4) };
}

/** The train as a map, with its middle at the origin, where the player starts. */
export function createTrainMap(): GameMap {
  const map = createEmptyMap(
    [
      [0, TRAIN_HALF_LENGTH],
      [0, -TRAIN_HALF_LENGTH],
    ],
    TRAIN_HALF_WIDTH,
  );
  map.ground = WAGONS.flat();
  layGrid(map);
  map.decorations = Array.from({ length: SCENERY_COUNT }, () =>
    placeScenery(randomBetween(-SCENERY_REACH, SCENERY_REACH)),
  );
  return map;
}

/** Lets the world rush past. */
export function moveScenery(deltaSeconds: number) {
  const { map, ride } = state;
  const step = TRAIN_SPEED * ride!.speedShare * deltaSeconds;
  ride!.distance += step;
  moveTunnel(ride!, step);
  map.decorations.forEach((decoration, index) => {
    decoration.y += step;
    if (decoration.y > SCENERY_REACH) {
      map.decorations[index] = placeScenery(decoration.y - SCENERY_REACH * 2);
    }
  });
}
