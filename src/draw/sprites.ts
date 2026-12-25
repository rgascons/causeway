/** Characters and scenery, as pictures that are painted once and then drawn many times. */
import type { Boss, HordeKind } from '../types/index.ts';
import { context as pageContext } from '../core/dom.ts';
import { drawPrism } from './blocks.ts';
import { SPRITE_PAINTERS } from './sprite-painters.ts';
import { isOnScreen, toScreen, zoom } from './view.ts';

/** Size of a sprite in map units, and the point in it that stands on the ground. */
const SPRITE_WIDTH = 130;
const SPRITE_HEIGHT = 180;
const FOOT_X = 65;
const FOOT_Y = 145;
/** Pixels per map unit, so that sprites stay sharp when zoomed in. */
const RESOLUTION = 3;
const DEFAULT_COLOR = '#884450';

/** Painted sprites by kind and look. Each is painted once, the first time it is needed. */
const spriteCache = new Map<string, HTMLCanvasElement>();

export const BOSS_COLORS: Record<Boss['sprite'], string> = {
  boss: '#2f6f6a',
  foreman: '#8a5a34',
};

export const MONSTER_COLORS: Record<HordeKind, string> = {
  acolyte: '#6a4a8c',
  grunt: '#8c4452',
  runner: '#a85a48',
  brute: '#6d3a58',
  digger: '#a8743a',
  shieldbearer: '#8f4a3a',
  lampkeeper: '#4a5a4a',
  powderCarrier: '#7a4a62',
  hauler: '#7a5a3a',
  twin: '#7a4a3a',
};

type SpriteKind = keyof typeof SPRITE_PAINTERS;

interface SpriteLook {
  color?: string;
  /** All white, for a moment after being hit. */
  isWhite?: boolean;
  /** Elites wear spikes. */
  hasCrown?: boolean;
}

/** How high up the crown sits. */
function crownHeight(kind: SpriteKind) {
  switch (kind) {
    case 'acolyte':
      return 46;
    case 'hauler':
      return 49;
    case 'twin':
      return 40;
    case 'brute':
      return 44;
    case 'lampkeeper':
      return 48;
    case 'shieldbearer':
      return 42;
    case 'grunt':
      return 32;
    case 'digger':
      return 27;
    default:
      return 17;
  }
}

function paintSprite(kind: SpriteKind, { color, isWhite, hasCrown }: SpriteLook) {
  const spriteCanvas = document.createElement('canvas');
  spriteCanvas.width = SPRITE_WIDTH * RESOLUTION;
  spriteCanvas.height = SPRITE_HEIGHT * RESOLUTION;
  const context = spriteCanvas.getContext('2d')!;
  context.setTransform(RESOLUTION, 0, 0, RESOLUTION, FOOT_X * RESOLUTION, FOOT_Y * RESOLUTION);
  SPRITE_PAINTERS[kind](context, color ?? DEFAULT_COLOR);
  if (hasCrown) {
    const y = -crownHeight(kind);
    drawPrism(context, -7, y, 3, 10, '#fff6d8', 0.1);
    drawPrism(context, 0, y + 3, 3, 10, '#fff6d8', 0.1);
    drawPrism(context, 7, y, 3, 10, '#fff6d8', 0.1);
  }
  if (isWhite) {
    context.globalCompositeOperation = 'source-atop';
    context.fillStyle = '#fff';
    context.fillRect(-100, -200, 300, 300);
  }
  return spriteCanvas;
}

/** The picture of a character or thing. Asking again for the same look is cheap. */
export function getSprite(kind: SpriteKind, look: SpriteLook = {}) {
  const key = [kind, look.color, look.isWhite, look.hasCrown].join();
  let sprite = spriteCache.get(key);
  if (!sprite) {
    sprite = paintSprite(kind, look);
    spriteCache.set(key, sprite);
  }
  return sprite;
}

/** A picture of a sprite that a page can show, for menus. */
export function spriteUrl(kind: SpriteKind) {
  return getSprite(kind).toDataURL?.() ?? '';
}

interface SpritePlacement {
  /** Above the ground. */
  height?: number;
  scale?: number;
  isFlipped?: boolean;
  /** Taller and thinner above 1, and flatter and wider below it. */
  stretch?: number;
}

/** Draws a sprite with its feet at a place on the ground. */
export function drawSprite(
  sprite: HTMLCanvasElement,
  x: number,
  y: number,
  { height = 0, scale = 1, isFlipped = false, stretch = 1 }: SpritePlacement = {},
) {
  const [screenX, screenY] = toScreen(x, y, height);
  const size = Math.max(1, scale);
  if (!isOnScreen([screenX, screenY], { side: 130 * size, top: 40 * size, bottom: 170 * size })) {
    return;
  }
  const width = SPRITE_WIDTH * scale * zoom * (2 - stretch);
  const drawnHeight = SPRITE_HEIGHT * scale * zoom * stretch;
  const top = screenY - (drawnHeight * FOOT_Y) / SPRITE_HEIGHT;
  if (!isFlipped) {
    pageContext.drawImage(sprite, screenX - width / 2, top, width, drawnHeight);
    return;
  }
  pageContext.save();
  pageContext.translate(screenX, 0);
  pageContext.scale(-1, 1);
  pageContext.drawImage(sprite, -width / 2, top, width, drawnHeight);
  pageContext.restore();
}
