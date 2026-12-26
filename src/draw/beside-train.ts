/** What the train meets on its way: the second train, stations, and the arches of tunnels. */
import type { Jumper, Ride, RivalCrew, RivalTrain, StationStop } from '../types/index.ts';
import { context } from '../core/dom.ts';
import { clamp, TAU } from '../core/utils.ts';
import { TILESETS } from '../data/tiles.ts';
import {
  CANNON_CHARGE_SECONDS,
  CANNON_OFFSET,
  CANNON_REACH,
  isDocked,
  PLANK_HALF_WIDTH,
  RIVAL_HALF_LENGTH,
  RIVAL_HALF_WIDTH,
  RIVAL_X,
} from '../world/rival-train.ts';
import { BREAKING_SECONDS } from '../world/burning-wagon.ts';
import { trainRear, WAGON_LENGTH } from '../world/train.ts';
import { drawWarning } from './ground.ts';
import { drawDisc, drawOutlinedText, fillCircle, strokeLine, traceSlice } from './shapes.ts';
import { drawSprite, getSprite, MONSTER_COLORS } from './sprites.ts';
import { floorPatternOf } from './tiles.ts';
import { drawBox, drawEngine } from './train.ts';
import { toScreen, useGroundTransform, useScreenTransform, zoom } from './view.ts';

const RIVAL_WAGONS = 2;
const RIVAL_WAGON_GAP = 30;
const JUMP_HEIGHT = 170;
const SHELL_HEIGHT = 330;
/** A group is drawn as no more than this many. */
const MAX_FIGURES = 4;

// ---------- the second train ----------

/** The look of one of a group. Packs show their leader, in the color of its kind. */
function drawFigure({ kind, isPack }: RivalCrew, x: number, y: number, height = 0) {
  const yellow = kind === 'grunt' ? '#2f7fe6' : '#efb810';
  const sprite = getSprite(kind, {
    color: isPack ? yellow : MONSTER_COLORS[kind],
    hasCrown: isPack,
  });
  drawSprite(sprite, x, y, { height, scale: isPack ? 1.4 : 1 });
}

function drawCrew(crew: RivalCrew, x: number, y: number, height = 0) {
  const figures = crew.isPack ? 1 : Math.min(MAX_FIGURES, crew.count);
  for (let index = 0; index < figures; index++) {
    drawFigure(crew, x + (index % 2) * 44 - 22, y + Math.floor(index / 2) * 44 - 22, height);
  }
}

function drawRivalWagons({ y }: RivalTrain) {
  const { slabColors } = TILESETS.smelter;
  const length = (RIVAL_HALF_LENGTH * 2 - RIVAL_WAGON_GAP) / RIVAL_WAGONS;
  const fillWagons = (style: string | CanvasPattern, margin: number) => {
    context.fillStyle = style;
    for (let wagon = 0; wagon < RIVAL_WAGONS; wagon++) {
      context.fillRect(
        RIVAL_X - RIVAL_HALF_WIDTH - margin,
        y - RIVAL_HALF_LENGTH + wagon * (length + RIVAL_WAGON_GAP) - margin,
        (RIVAL_HALF_WIDTH + margin) * 2,
        length + margin * 2,
      );
    }
  };
  for (const [depth, color, margin] of [
    [36, slabColors[0], 8],
    [28, '#3b1512', 3],
    [12, '#5e211b', 3],
    [0, '#c9973f', 3],
  ] as const) {
    useGroundTransform(depth);
    fillWagons(color, margin);
  }
  fillWagons(floorPatternOf(TILESETS.smelter), -5);
}

/** The second train, with everyone who is still aboard, and its cannon until that is docked. */
export function drawRival(now: number, ride: Ride) {
  const { rival } = ride;
  if (!rival) {
    return;
  }
  drawRivalWagons(rival);
  drawEngine(now, ride, {
    x: RIVAL_X,
    y: rival.y,
    halfLength: RIVAL_HALF_LENGTH,
    cabinColor: '#2f3a5c',
  });
  for (const crew of rival.crews) {
    drawCrew(crew, RIVAL_X, rival.y + crew.y);
  }
  if (rival.hasCannon && !isDocked(rival)) {
    drawSprite(getSprite('cannon'), CANNON_OFFSET.x, CANNON_OFFSET.y + rival.y);
  }
}

/** The way across. The planks turn red shortly before they are pulled away. */
export function drawPlanks(now: number, { rival }: Ride) {
  if (!rival || !isDocked(rival)) {
    return;
  }
  const isAlarming = rival.phase === 'warning' && Math.floor(now / 160) % 2 === 0;
  for (const y of rival.planks) {
    for (let board = 0; board < 4; board++) {
      const top = y - PLANK_HALF_WIDTH + 5 + board * 21;
      context.fillStyle = '#2a1d14';
      context.fillRect(-276, top - 2, 132, 21);
      const woodColor = board % 2 ? '#b98a58' : '#a87b4c';
      context.fillStyle = isAlarming ? '#e2331c' : woodColor;
      context.fillRect(-274, top, 128, 17);
    }
  }
}

/** The circle to stand in beside the cannon, which fills up until it blows. */
export function drawCannonCircle({ rival }: Ride) {
  if (!rival?.hasCannon || !isDocked(rival)) {
    return;
  }
  const { x, y } = CANNON_OFFSET;
  drawDisc(x, y, CANNON_REACH, '#ff8a2e2a', '#ff8a2e', 5);
  if (rival.chargeSeconds > 0) {
    const angle = (TAU * rival.chargeSeconds) / CANNON_CHARGE_SECONDS;
    traceSlice(x, y, CANNON_REACH, -1.57, -1.57 + angle);
    context.fillStyle = '#ff8a2eaa';
    context.fill();
  }
}

export function drawShellWarnings({ rival }: Ride) {
  for (const { x, y, radius, secondsLeft, totalSeconds } of rival?.shells ?? []) {
    drawWarning(x, y, radius, 1 - secondsLeft / totalSeconds, 'powder');
  }
}

function drawShells({ rival }: Ride) {
  for (const { x, y, secondsLeft, totalSeconds } of rival?.shells ?? []) {
    const share = 1 - secondsLeft / totalSeconds;
    const fromX = CANNON_OFFSET.x + 40;
    const position = toScreen(
      fromX + (x - fromX) * share,
      CANNON_OFFSET.y + (y - CANNON_OFFSET.y) * share,
      Math.sin(share * Math.PI) * SHELL_HEIGHT + 30 * (1 - share),
    );
    fillCircle(...position, 13 * zoom, '#14161a');
    fillCircle(...position, 9 * zoom, '#3d4450');
    fillCircle(position[0] - 3 * zoom, position[1] - 3 * zoom, 3 * zoom, '#aab4c2');
  }
}

/** Where those in the air will land. */
export function drawLandings({ jumpers }: Ride) {
  for (const { x, y, radius, secondsLeft, totalSeconds } of jumpers) {
    drawWarning(x, y, radius, 1 - secondsLeft / totalSeconds);
  }
}

function drawJumper({ crew, fromX, fromY, x, y, secondsLeft, totalSeconds }: Jumper) {
  const share = clamp(1 - secondsLeft / totalSeconds, 0, 1);
  const height = Math.sin(share * Math.PI) * JUMP_HEIGHT;
  drawCrew(crew, fromX + (x - fromX) * share, fromY + (y - fromY) * share, height);
}

/** Everything in the air between both trains. */
export function drawFlights(ride: Ride) {
  ride.jumpers.forEach(drawJumper);
  drawShells(ride);
}

// ---------- stations ----------

/** A platform on the near side, with lamps and a sign. It is too low to hide the train. */
export function drawStation(now: number, { station }: Ride) {
  if (!station) {
    return;
  }
  useScreenTransform();
  const { y } = station;
  drawBox({ x: [186, 540], y: [y - 470, y + 470], height: [-84, 2] }, '#6d6672');
  drawBox({ x: [186, 206], y: [y - 470, y + 470], height: [2, 5] }, '#d8b04a');
  // a waiting room, with light in its windows
  drawBox({ x: [420, 520], y: [y - 190, y + 140], height: [2, 104] }, '#5a4436');
  drawBox({ x: [405, 535], y: [y - 208, y + 158], height: [104, 120] }, '#7d352c');
  for (const windowY of [y - 150, y - 60, y + 30]) {
    drawBox({ x: [520, 522], y: [windowY, windowY + 52], height: [30, 78] }, '#ffd98a');
  }
  drawBox({ x: [448, 492], y: [y + 140, y + 142], height: [24, 76] }, '#ffd98a');
  for (const lampY of [y - 380, y - 40, y + 300]) {
    drawPlatformLamp(now, lampY);
  }
  drawSign(station);
}

function drawPlatformLamp(now: number, y: number) {
  drawBox({ x: [316, 324], y: [y - 4, y + 4], height: [2, 92] }, '#2b2f38');
  const [x, screenY] = toScreen(320, y, 100);
  const flicker = 1 + Math.sin(now / 130 + y) * 0.04;
  fillCircle(x, screenY, 44 * zoom * flicker, '#ffd23f2a');
  fillCircle(x, screenY, 20 * zoom * flicker, '#ffe28a88');
  fillCircle(x, screenY, 9 * zoom, '#fff6d8');
}

function drawSign({ y, name }: StationStop) {
  drawBox({ x: [296, 304], y: [y + 126, y + 134], height: [2, 60] }, '#4a3424');
  const [x, screenY] = toScreen(300, y + 130, 72);
  context.fillStyle = '#24465a';
  context.fillRect(x - 66 * zoom, screenY - 15 * zoom, 132 * zoom, 30 * zoom);
  context.strokeStyle = '#f3ead8';
  context.lineWidth = 2.5 * zoom;
  context.strokeRect(x - 66 * zoom, screenY - 15 * zoom, 132 * zoom, 30 * zoom);
  context.font = `800 ${17 * zoom}px "Alegreya Sans",sans-serif`;
  context.textAlign = 'center';
  drawOutlinedText(name, x, screenY + 6 * zoom, '#f3ead8', 3);
}

// ---------- tunnels ----------

/** Its near side is cut away, and the rest is thin, so that it never hides the player for long. */
function drawArch(y: number) {
  const rock = '#4b4456';
  drawBox({ x: [-1000, -580], y: [y - 60, y + 60], height: [-90, 300] }, rock);
  context.globalAlpha = 0.72;
  drawBox({ x: [-1000, 212], y: [y - 26, y + 26], height: [235, 310] }, '#5a5266');
  for (let x = -550; x <= 130; x += 85) {
    drawBox({ x: [x, x + 62], y: [y + 26, y + 32], height: [228, 256] }, '#7a7088');
  }
  context.globalAlpha = 1;
}

/** Both ends of a tunnel. They go over the train and everyone on it. */
export function drawArches({ tunnel }: Ride) {
  if (tunnel) {
    drawArch(tunnel.exitY);
    drawArch(tunnel.entryY);
  }
}

// ---------- the burning wagon ----------

/** The wagon that dropped off, on its way out of sight, in flames. */
export function drawLooseWagon(now: number, ride: Ride) {
  const { looseWagon } = ride;
  if (!looseWagon) {
    return;
  }
  const { slabColors } = TILESETS.train;
  const front = trainRear(ride) + 26 + looseWagon.distance;
  for (const [depth, color, margin] of [
    [32, slabColors[0], 10],
    [22, slabColors[1], 4],
    [0, slabColors[3], 4],
  ] as const) {
    useGroundTransform(depth);
    context.fillStyle = color;
    context.fillRect(-160 - margin, front - margin, 320 + margin * 2, WAGON_LENGTH + margin * 2);
  }
  context.fillStyle = floorPatternOf(TILESETS.train);
  context.fillRect(-154, front + 6, 308, WAGON_LENGTH - 12);
  for (let flame = 0; flame < 22; flame++) {
    const x = ((flame * 73) % 280) - 140;
    const y = front + 30 + ((flame * 131) % (WAGON_LENGTH - 60));
    const radius = 30 + 9 * Math.sin(now / 90 + flame * 2);
    drawDisc(x, y, radius, '#e2331ccc');
    drawDisc(x, y, radius * 0.5, '#ffb04a');
  }
}

/** Smoke and light over the wagon while it burns, and a coupling that glows before it breaks. */
export function drawWagonFire(now: number, ride: Ride) {
  const { wagonFire } = ride;
  if (!wagonFire) {
    return;
  }
  const front = trainRear(ride) - WAGON_LENGTH;
  if (wagonFire.secondsLeft < BREAKING_SECONDS && Math.floor(now / 140) % 2 === 0) {
    strokeLine([-150, front - 13], [150, front - 13], '#ff3b2a', 34);
  }
  context.globalAlpha = 0.14 + 0.04 * Math.sin(now / 80);
  context.fillStyle = '#ff5a1f';
  context.fillRect(-160, front, 320, WAGON_LENGTH);
  context.globalAlpha = 1;
}

/** Black smoke over the burning wagon, which the wind of the ride carries off. */
export function drawWagonSmoke(now: number, ride: Ride) {
  if (!ride.wagonFire) {
    return;
  }
  const front = trainRear(ride) - WAGON_LENGTH;
  for (let puff = 0; puff < 12; puff++) {
    const age = (now / 1600 + puff / 12) % 1;
    const [x, y] = toScreen(
      ((puff * 97) % 260) - 130,
      front + ((puff * 151) % WAGON_LENGTH) + age * 380,
      20 + age * 230,
    );
    context.globalAlpha = 0.3 * (1 - age);
    fillCircle(x, y, (20 + age * 46) * zoom, '#2a2528');
  }
  context.globalAlpha = 1;
}
