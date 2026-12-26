/** What the train meets on its way: the second train, stations, and the arches of tunnels. */
import type { Jumper, Ride, RivalCrew, RivalTrain, StationStop } from '../types/index.ts';
import { context } from '../core/dom.ts';
import { clamp } from '../core/utils.ts';
import { TILESETS } from '../data/tiles.ts';
import { RIVAL_HALF_LENGTH, RIVAL_HALF_WIDTH, RIVAL_X } from '../world/rival-train.ts';
import { drawWarning } from './ground.ts';
import { drawOutlinedText, fillCircle } from './shapes.ts';
import { drawSprite, getSprite, MONSTER_COLORS } from './sprites.ts';
import { floorPatternOf } from './tiles.ts';
import { drawBox, drawEngine, drawTrack } from './train.ts';
import { toScreen, useGroundTransform, useScreenTransform, zoom } from './view.ts';

const RIVAL_WAGONS = 2;
const RIVAL_WAGON_GAP = 30;
const JUMP_HEIGHT = 170;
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

/** The second train on its own track, with everyone who has not leapt across yet. */
export function drawRival(now: number, ride: Ride) {
  const { rival } = ride;
  if (!rival) {
    return;
  }
  drawTrack(ride, RIVAL_X);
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

export function drawJumpers({ jumpers }: Ride) {
  jumpers.forEach(drawJumper);
}

// ---------- stations ----------

/** A platform on the far side, with lamps and a sign. */
export function drawStation(now: number, { station }: Ride) {
  if (!station) {
    return;
  }
  useScreenTransform();
  const { y } = station;
  drawBox({ x: [-520, -186], y: [y - 470, y + 470], height: [-84, 2] }, '#6d6672');
  drawBox({ x: [-206, -186], y: [y - 470, y + 470], height: [2, 5] }, '#d8b04a');
  // a waiting room, with light in its windows
  drawBox({ x: [-500, -390], y: [y - 210, y + 120], height: [2, 118] }, '#5a4436');
  drawBox({ x: [-515, -375], y: [y - 228, y + 138], height: [118, 134] }, '#7d352c');
  for (const windowY of [y - 170, y - 80, y + 10]) {
    drawBox({ x: [-390, -388], y: [windowY, windowY + 52], height: [36, 88] }, '#ffd98a');
  }
  for (const lampY of [y - 380, y + 270, y + 420]) {
    drawPlatformLamp(now, lampY);
  }
  drawSign(station);
}

function drawPlatformLamp(now: number, y: number) {
  drawBox({ x: [-262, -254], y: [y - 4, y + 4], height: [2, 104] }, '#2b2f38');
  const [x, screenY] = toScreen(-258, y, 112);
  const flicker = 1 + Math.sin(now / 130 + y) * 0.04;
  fillCircle(x, screenY, 44 * zoom * flicker, '#ffd23f2a');
  fillCircle(x, screenY, 20 * zoom * flicker, '#ffe28a88');
  fillCircle(x, screenY, 9 * zoom, '#fff6d8');
}

function drawSign({ y }: StationStop) {
  drawBox({ x: [-300, -292], y: [y + 176, y + 184], height: [2, 70] }, '#4a3424');
  const [x, screenY] = toScreen(-296, y + 180, 84);
  context.fillStyle = '#24465a';
  context.fillRect(x - 66 * zoom, screenY - 15 * zoom, 132 * zoom, 30 * zoom);
  context.strokeStyle = '#f3ead8';
  context.lineWidth = 2.5 * zoom;
  context.strokeRect(x - 66 * zoom, screenY - 15 * zoom, 132 * zoom, 30 * zoom);
  context.font = `800 ${17 * zoom}px "Alegreya Sans",sans-serif`;
  context.textAlign = 'center';
  drawOutlinedText('Halfway Halt', x, screenY + 6 * zoom, '#f3ead8', 3);
}

// ---------- tunnels ----------

/** Its near side is cut away, and the rest is thin, so that it never hides the player for long. */
function drawArch(y: number) {
  const rock = '#4b4456';
  drawBox({ x: [-900, -212], y: [y - 60, y + 60], height: [-90, 300] }, rock);
  context.globalAlpha = 0.72;
  drawBox({ x: [-900, 212], y: [y - 26, y + 26], height: [235, 310] }, '#5a5266');
  for (let x = -190; x <= 130; x += 85) {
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
