/** The last train: its rails, wheels and engine, and the signs of bends and beams. */
import type { Beam, Bend, Point, Ride } from '../types/index.ts';
import { context } from '../core/dom.ts';
import { clamp, TAU } from '../core/utils.ts';
import { MAGNET_COLOR, magnetProgress } from '../game/magnet.ts';
import { state } from '../game/state.ts';
import { TRAIN_HALF_LENGTH, TRAIN_HALF_WIDTH, trainRear, WAGON_GAPS } from '../world/train.ts';
import { isSliding } from '../world/twists.ts';
import { shadeColor } from './blocks.ts';
import { drawDisc, drawOutlinedText, fillCircle, fillPolygon, strokeLine } from './shapes.ts';
import {
  toScreen,
  useGroundTransform,
  useScreenTransform,
  viewHeight,
  viewWidth,
  zoom,
} from './view.ts';

/** How far the track lies below the floor of the wagons. */
const TRACK_DEPTH = 84;
const TRACK_REACH = 1500;
const TRACK_PIECE = 100;
const RAIL_DISTANCE = 95;
/** How far to the side the track runs at the end of a bend. */
const BEND_REACH = 420;
const WHEEL_RADIUS = 21;
/** Where the wheels of each wagon are, from its middle. */
const WHEEL_OFFSETS = [-150, -95, 95, 150];
const BEAM_HEIGHT = 62;
const WARNING_COLOR = '#ff5a3d';

// ---------- the track ----------

/** How far the track has turned: 0 on a straight one, and up to 1 in the middle of a bend. */
function bendStrength(bend: Bend | null) {
  if (!bend) {
    return 0;
  }
  const isComing = clamp(1 - bend.warningSeconds / 1.5, 0, 1);
  return isComing * clamp(bend.slideSeconds / 0.6, 0, 1);
}

/** The middle of the track. Under the train it is straight, because the wagons are. */
function trackMiddle(y: number, turn: number) {
  const beyondTrain = Math.max(0, Math.abs(y) - TRAIN_HALF_LENGTH * 0.6) / 1000;
  return -turn * BEND_REACH * beyondTrain ** 2;
}

/** Rails and sleepers, which rush past under the train, or under the one beside it. */
export function drawTrack({ bend, distance }: Ride, middle = 0) {
  const turn = bendStrength(bend) * (bend?.side ?? 0);
  useGroundTransform(TRACK_DEPTH);
  const offset = distance % TRACK_PIECE;
  for (let y = -TRACK_REACH + offset; y < TRACK_REACH; y += TRACK_PIECE) {
    const x = middle + trackMiddle(y, turn);
    strokeLine([x - 150, y], [x + 150, y], '#2a211b', 30);
    strokeLine([x - 146, y - 3], [x + 146, y - 3], '#4a3a2d', 20);
  }
  for (const side of [-1, 1]) {
    for (let y = -TRACK_REACH; y < TRACK_REACH; y += TRACK_PIECE) {
      const from: Point = [middle + trackMiddle(y, turn) + side * RAIL_DISTANCE, y];
      const to: Point = [
        middle + trackMiddle(y + TRACK_PIECE, turn) + side * RAIL_DISTANCE,
        y + TRACK_PIECE,
      ];
      strokeLine(from, to, '#11141a', 15);
      strokeLine(from, to, '#8f9aa8', 6);
    }
  }
}

/** The wheels on the side that faces the viewer. */
export function drawWheels({ distance, wagonCount }: Ride) {
  useScreenTransform();
  const ends = [-TRAIN_HALF_LENGTH, ...WAGON_GAPS, TRAIN_HALF_LENGTH];
  const turned = distance / WHEEL_RADIUS;
  for (let wagon = 0; wagon < wagonCount; wagon++) {
    const middle = (ends[wagon] + ends[wagon + 1]) / 2;
    for (const wheelOffset of WHEEL_OFFSETS) {
      drawWheel(TRAIN_HALF_WIDTH - 12, middle + wheelOffset, turned);
    }
  }
}

function drawWheel(x: number, y: number, turned: number) {
  const pointAt = (angle: number, reach: number) =>
    toScreen(x, y + Math.cos(angle) * reach, Math.sin(angle) * reach - 62);
  const circleOf = (reach: number) =>
    Array.from({ length: 14 }, (_, index) => pointAt((index / 14) * TAU, reach));
  fillPolygon(circleOf(WHEEL_RADIUS), '#14171d');
  fillPolygon(circleOf(WHEEL_RADIUS - 5), '#5a6472');
  for (const quarter of [0, 0.25]) {
    const angle = -turned + quarter * TAU;
    strokeLine(
      pointAt(angle, WHEEL_RADIUS - 5),
      pointAt(angle + Math.PI, WHEEL_RADIUS - 5),
      '#14171d',
      4 * zoom,
    );
  }
}

/** The seams where one wagon ends and the next begins. */
export function drawCouplings({ wagonCount }: Ride) {
  for (const y of WAGON_GAPS.slice(0, wagonCount - 1)) {
    strokeLine([-104, y], [104, y], '#1a1d24', 30);
    for (const x of [-60, 0, 60]) {
      strokeLine([x, y - 20], [x, y + 20], '#6d7785', 16);
    }
  }
}

// ---------- the engine ----------

interface Box {
  x: [from: number, to: number];
  y: [from: number, to: number];
  height: [bottom: number, top: number];
}

/** A block that stands along the track. Only three of its sides can ever be seen. */
export function drawBox(
  { x: [left, right], y: [front, back], height: [bottom, top] }: Box,
  color: string,
) {
  fillPolygon(
    [
      toScreen(right, front, bottom),
      toScreen(right, back, bottom),
      toScreen(right, back, top),
      toScreen(right, front, top),
    ],
    shadeColor(color, -0.32),
  );
  fillPolygon(
    [
      toScreen(left, back, bottom),
      toScreen(right, back, bottom),
      toScreen(right, back, top),
      toScreen(left, back, top),
    ],
    color,
  );
  fillPolygon(
    [
      toScreen(left, front, top),
      toScreen(right, front, top),
      toScreen(right, back, top),
      toScreen(left, back, top),
    ],
    shadeColor(color, 0.22),
  );
}

interface EnginePlace {
  /** The middle of the train it pulls, and how long that is. */
  x: number;
  y: number;
  halfLength: number;
  cabinColor: string;
}

const OWN_ENGINE: EnginePlace = {
  x: 0,
  y: 0,
  halfLength: TRAIN_HALF_LENGTH,
  cabinColor: '#7d352c',
};

/** Pulls a train from its far end, so nobody is ever hidden behind it. */
export function drawEngine(now: number, { distance, speedShare }: Ride, place = OWN_ENGINE) {
  useScreenTransform();
  const { x, cabinColor } = place;
  const back = place.y - place.halfLength - 34;
  const block = (
    halfWidth: number,
    from: number,
    to: number,
    height: Box['height'],
    color: string,
  ) => drawBox({ x: [x - halfWidth, x + halfWidth], y: [back - from, back - to], height }, color);
  block(110, 420, 0, [-60, -18], '#2b2f38');
  block(34, 392, 356, [90, 165], '#3a3f4a');
  block(72, 410, 120, [-18, 92], '#59443c');
  block(75, 344, 330, [-18, 96], '#c9973f');
  block(75, 254, 240, [-18, 96], '#c9973f');
  block(105, 130, 0, [-18, 120], cabinColor);
  block(118, 142, -10, [120, 134], '#3a2a28');

  // the open door of the furnace, which flickers
  const glow = 0.75 + 0.25 * Math.sin(now / 90);
  const door = [
    toScreen(x - 42, back, 8),
    toScreen(x + 42, back, 8),
    toScreen(x + 42, back, 74),
    toScreen(x - 42, back, 74),
  ];
  fillPolygon(door, '#2a0f08');
  context.globalAlpha = glow;
  fillPolygon(door, '#ff8a2e');
  context.globalAlpha = 1;
  // standing still, it only puffs a little
  drawSmokePuffs(x, back - 374, distance / 1300 + now / 9000, 0.25 + 0.75 * speedShare);
}

function drawSmokePuffs(chimneyX: number, chimneyY: number, time: number, trail: number) {
  for (let puff = 0; puff < 9; puff++) {
    const age = (time + puff / 9) % 1;
    const [x, y] = toScreen(
      chimneyX + Math.sin(puff * 2.4) * 40 * age,
      chimneyY + age * 760 * trail,
      175 + age * 190,
    );
    context.globalAlpha = 0.42 * (1 - age);
    fillCircle(x, y, (18 + age * 52) * zoom, '#aab2c0');
  }
  context.globalAlpha = 1;
}

// ---------- bends ----------

/** Arrows on the floor that point to where everything slides, and red light along that edge. */
export function drawBendSigns(now: number, ride: Ride) {
  const { bend } = ride;
  if (!bend) {
    return;
  }
  const rear = trainRear(ride);
  const { side } = bend;
  const isMoving = isSliding(bend);
  const blink = 0.45 + 0.35 * Math.sin(now / 70);
  context.globalAlpha = isMoving ? 0.5 : blink;
  const edge = side * (TRAIN_HALF_WIDTH - 12);
  strokeLine([edge, -TRAIN_HALF_LENGTH + 60], [edge, rear - 60], WARNING_COLOR, isMoving ? 24 : 14);
  context.globalAlpha = isMoving ? 0.34 : blink * 0.7;
  const shift = isMoving ? (now / 3) % 90 : 0;
  for (let y = -TRAIN_HALF_LENGTH + 90; y < rear - 40; y += 165) {
    for (let place = -90; place <= 0; place += 90) {
      drawArrowhead((place + shift) * side, y, side);
    }
  }
  context.globalAlpha = 1;
}

function drawArrowhead(x: number, y: number, side: number) {
  fillPolygon(
    [
      [x, y - 30],
      [x + 46 * side, y],
      [x, y + 30],
    ],
    '#ffd98a',
  );
}

// ---------- beams ----------

/** Where a beam is on the floor. This is what the player has to watch. */
export function drawBeamShadows(ride: Ride) {
  const { beams } = ride;
  const rear = trainRear(ride);
  for (const { y, startX, endX } of beams) {
    if (y > -TRAIN_HALF_LENGTH && y < rear) {
      strokeLine([startX + 8, y], [endX - 8, y], '#00000066', 34);
      strokeLine([startX + 8, y], [endX - 8, y], `${WARNING_COLOR}cc`, 9);
      // the place it reaches in a third of a second
      strokeLine([startX + 8, y + 150], [endX - 8, y + 150], `${WARNING_COLOR}55`, 7);
    }
  }
}

function drawBeam({ y, startX, endX }: Beam) {
  const isFromLeft = startX <= -TRAIN_HALF_WIDTH;
  const isFromRight = endX >= TRAIN_HALF_WIDTH;
  const left = isFromLeft ? startX - 60 : startX;
  const right = isFromRight ? endX + 60 : endX;
  const drawPost = (x: number) =>
    drawBox({ x: [x - 13, x + 13], y: [y - 13, y + 13], height: [-90, BEAM_HEIGHT] }, '#6e4a2f');
  if (isFromLeft) {
    drawPost(left);
  }
  drawBox(
    { x: [left, right], y: [y - 13, y + 13], height: [BEAM_HEIGHT - 26, BEAM_HEIGHT] },
    '#9a683f',
  );
  for (let x = startX + 40; x < endX - 10; x += 80) {
    drawBox(
      { x: [x, x + 34], y: [y - 14, y + 14], height: [BEAM_HEIGHT - 27, BEAM_HEIGHT + 1] },
      '#e2b23c',
    );
  }
  if (isFromRight) {
    drawPost(right);
  }
}

/** The beams themselves, over everyone's heads. */
export function drawBeams({ beams }: Ride) {
  beams.forEach(drawBeam);
}

/** Points to a beam that is coming but not on screen yet, which matters most on a phone. */
export function drawBeamAlarm(now: number, { beams }: Ride) {
  const { hero } = state;
  for (const beam of beams) {
    const [x, y] = toScreen(clamp(hero.x, beam.startX, beam.endX), beam.y);
    const isVisible = x < viewWidth - 20 && y > 90;
    if (beam.hasPassedHero || isVisible) {
      continue;
    }
    const pulse = 1 + 0.15 * Math.sin(now / 70);
    const signX = clamp(x, 60, viewWidth - 46);
    const signY = clamp(y, 150, viewHeight - 60);
    fillPolygon(
      [
        [signX, signY - 24 * pulse],
        [signX + 27 * pulse, signY + 20 * pulse],
        [signX - 27 * pulse, signY + 20 * pulse],
      ],
      WARNING_COLOR,
    );
    context.font = '800 26px "Alegreya Sans",sans-serif';
    context.textAlign = 'center';
    drawOutlinedText('!', signX, signY + 13, '#fff', 4);
  }
}

/** Rings that close in on the player while they are a magnet, and a glow that grows with the loot. */
export function drawMagnet({ magnet }: Ride) {
  if (!magnet || magnet.dropCount === 0) {
    return;
  }
  const { hero } = state;
  const progress = magnetProgress(magnet);
  drawDisc(hero.x, hero.y, 34 + 62 * progress, `${MAGNET_COLOR}55`, MAGNET_COLOR, 3);
  if (progress === 1) {
    return;
  }
  for (let ring = 0; ring < 4; ring++) {
    const closeness = (magnet.age * 1.5 + ring / 4) % 1;
    context.globalAlpha = closeness * 0.6;
    drawDisc(hero.x, hero.y, 330 * (1 - closeness) + 24, null, MAGNET_COLOR, 5);
  }
  context.globalAlpha = 1;
}

/** A little light around the furnace, on the floor of the first wagon. */
export function drawFurnaceGlow(now: number) {
  const radius = 150 + Math.sin(now / 110) * 8;
  drawDisc(0, -TRAIN_HALF_LENGTH + 40, radius, '#ff8a2e22');
}
