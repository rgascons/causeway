/**
 * Paints the floor of each tileset: one square picture that is repeated over the whole path.
 * Patterns that cross its edge have to be painted on the opposite side as well.
 */
import type { Point, Tileset } from '../types/index.ts';
import { context as pageContext } from '../core/dom.ts';
import { TAU } from '../core/utils.ts';

type Painter = (context: CanvasRenderingContext2D, colors: string[], fleckColor: string) => void;

/** Width and height of the picture. */
const PATTERN_SIZE = 256;
const CELL_SIZE = 64;
const CELLS = PATTERN_SIZE / CELL_SIZE;

const PAINTERS: Record<Tileset['floorPattern'], Painter> = {
  slab: (context, colors) => {
    paintSquares(context, (column, row) => colors[(column * 2 + row * 3) % 5]);
  },
  check: (context, colors) => {
    // like a chessboard, with a few tiles in a second shade
    const shadeOf = (column: number, row: number) => ((column * row) % 3 === 2 ? 2 : 0);
    paintSquares(context, (column, row) => colors[((column + row) % 2) + shadeOf(column, row)]);
  },
  plate: paintPlates,
  hex: paintHexagons,
  leaf: paintLeaves,
  rubble: paintRubble,
  planks: paintPlanks,
};

/** The floor of a tileset, painted the first time it is needed. */
export function floorPatternOf(tileset: Tileset): CanvasPattern {
  if (tileset.cachedPattern) {
    return tileset.cachedPattern;
  }
  const canvas = document.createElement('canvas');
  canvas.width = PATTERN_SIZE;
  canvas.height = PATTERN_SIZE;
  const context = canvas.getContext('2d')!;
  context.fillStyle = tileset.groutColor;
  context.fillRect(0, 0, PATTERN_SIZE, PATTERN_SIZE);
  PAINTERS[tileset.floorPattern](context, tileset.tileColors, tileset.fleckColor ?? '#fff');

  tileset.previewUrl = canvas.toDataURL?.();
  tileset.cachedPattern = pageContext.createPattern(canvas, 'repeat')!;
  return tileset.cachedPattern;
}

function paintSquares(
  context: CanvasRenderingContext2D,
  colorOf: (column: number, row: number) => string,
) {
  for (let row = 0; row < CELLS; row++) {
    for (let column = 0; column < CELLS; column++) {
      const x = column * CELL_SIZE + 2;
      const y = row * CELL_SIZE + 2;
      context.fillStyle = colorOf(column, row);
      context.fillRect(x, y, 60, 60);
      context.fillStyle = '#00000012';
      context.fillRect(x, y + 50, 60, 10);
    }
  }
}

/** Long metal plates with a rivet in each corner. */
function paintPlates(context: CanvasRenderingContext2D, colors: string[]) {
  const rivets: Point[] = [
    [10, 12],
    [50, 12],
    [10, 112],
    [50, 112],
  ];
  for (let row = 0; row < 2; row++) {
    for (let column = 0; column < CELLS; column++) {
      const x = column * CELL_SIZE;
      const top = (row * 128 + (column % 2) * CELL_SIZE) % PATTERN_SIZE;
      for (const y of [top, top - PATTERN_SIZE]) {
        context.fillStyle = colors[(column + row * 2) % 4];
        context.fillRect(x + 3, y + 3, 58, 122);
        context.fillStyle = '#ffffff18';
        context.fillRect(x + 3, y + 3, 58, 5);
        context.fillStyle = '#2f333a';
        for (const [rivetX, rivetY] of rivets) {
          context.fillRect(x + rivetX, y + rivetY, 5, 5);
        }
      }
    }
  }
}

function paintHexagons(context: CanvasRenderingContext2D, colors: string[]) {
  const corners: Point[] = [
    [30, -20],
    [30, 20],
    [0, 40],
    [-30, 20],
    [-30, -20],
  ];
  // one extra on each side, because hexagons stick out of their cell
  for (let row = -1; row <= CELLS; row++) {
    for (let column = -1; column <= CELLS; column++) {
      const isOddRow = Math.abs(row % 2) === 1;
      const x = column * CELL_SIZE + (isOddRow ? CELL_SIZE / 2 : 0);
      const y = row * CELL_SIZE;
      const colorIndex = (((column + CELLS) % CELLS) * 3 + ((row + CELLS) % CELLS) * 2) % 4;
      context.fillStyle = colors[colorIndex];
      context.beginPath();
      context.moveTo(x, y - 40);
      for (const [cornerX, cornerY] of corners) {
        context.lineTo(x + cornerX, y + cornerY);
      }
      context.closePath();
      context.fill();
    }
  }
}

/** Numbers from 0 to 1 that are the same every time, so that a floor never changes. */
function createPatternRandom(firstSeed: number) {
  let seed = firstSeed;
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

/** Rough stones of many shapes, with a glint of something here and there. */
function paintRubble(context: CanvasRenderingContext2D, colors: string[], fleckColor: string) {
  const nextRandom = createPatternRandom(11);
  for (let row = 0; row < CELLS; row++) {
    for (let column = 0; column < CELLS; column++) {
      const x = column * CELL_SIZE + (row % 2 ? 48 : 16);
      const y = row * CELL_SIZE + 32;
      const corners = Array.from({ length: 7 }, (_, index): Point => {
        const angle = (index / 7) * TAU + nextRandom() * 0.5;
        const reach = 29 + nextRandom() * 9;
        return [Math.cos(angle) * reach, Math.sin(angle) * reach];
      });
      const color = colors[Math.floor(nextRandom() * colors.length)];
      const stoneFleck = nextRandom() < 0.35 ? fleckColor : null;
      for (const offsetX of [0, -PATTERN_SIZE]) {
        for (const offsetY of [-PATTERN_SIZE, 0, PATTERN_SIZE]) {
          paintStone(context, x + offsetX, y + offsetY, corners, color, stoneFleck);
        }
      }
    }
  }
}

function paintStone(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  corners: Point[],
  color: string,
  fleckColor: string | null,
) {
  context.fillStyle = color;
  context.beginPath();
  for (const [cornerX, cornerY] of corners) {
    context.lineTo(x + cornerX, y + cornerY);
  }
  context.closePath();
  context.fill();
  if (fleckColor) {
    context.fillStyle = fleckColor;
    context.fillRect(x - 8, y - 4, 6, 4);
    context.fillRect(x + 3, y + 5, 4, 4);
  }
}

/** Long boards side by side, each made of pieces that end in different places. */
function paintPlanks(context: CanvasRenderingContext2D, colors: string[]) {
  const boardWidth = 32;
  const pieceLength = 128;
  for (let board = 0; board < PATTERN_SIZE / boardWidth; board++) {
    const y = board * boardWidth;
    const offset = ((board * 48) % pieceLength) - pieceLength;
    for (let piece = 0; piece < 3; piece++) {
      const x = offset + piece * pieceLength;
      // the last piece continues as the first one on the other side
      context.fillStyle = colors[(board * 3 + (piece % 2)) % colors.length];
      context.fillRect(x + 2, y + 2, pieceLength - 4, boardWidth - 4);
      context.fillStyle = '#00000018';
      context.fillRect(x + 2, y + boardWidth - 9, pieceLength - 4, 7);
      context.fillRect(x + 22, y + 11, 60, 2);
      context.fillStyle = '#2b2119';
      for (const nailX of [x + 7, x + pieceLength - 11]) {
        context.fillRect(nailX, y + 8, 4, 4);
        context.fillRect(nailX, y + 20, 4, 4);
      }
    }
  }
}

/** Patches of grass with fallen leaves on them, always scattered in the same way. */
function paintLeaves(context: CanvasRenderingContext2D) {
  const leafColors = ['#a5533a', '#b8703f', '#8a4632', '#c08a4a'];
  const nextRandom = createPatternRandom(7);
  const paintSpot = (radiusX: () => number, radiusY: () => number, color: string) => {
    const x = nextRandom() * PATTERN_SIZE;
    const y = nextRandom() * PATTERN_SIZE;
    const width = radiusX();
    const height = radiusY();
    const rotation = nextRandom() * 3;
    context.fillStyle = color;
    for (const offsetX of [-PATTERN_SIZE, 0, PATTERN_SIZE]) {
      for (const offsetY of [-PATTERN_SIZE, 0, PATTERN_SIZE]) {
        context.beginPath();
        context.ellipse(x + offsetX, y + offsetY, width, height, rotation, 0, TAU);
        context.fill();
      }
    }
  };
  for (let index = 0; index < 16; index++) {
    paintSpot(
      () => 20 + nextRandom() * 22,
      () => 14 + nextRandom() * 16,
      index % 2 ? '#64723f' : '#7b8952',
    );
  }
  for (let index = 0; index < 46; index++) {
    paintSpot(
      () => 6,
      () => 3,
      leafColors[index % leafColors.length],
    );
  }
}
