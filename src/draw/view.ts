/** The camera, the size of the canvas, and turning places on the ground into places on screen. */
import type { Point } from '../types/index.ts';
import { canvas, context } from '../core/dom.ts';
import { clamp, ISO_SCALE_X, ISO_SCALE_Y } from '../core/utils.ts';

export let viewWidth = 1;
export let viewHeight = 1;
/** How much larger than usual everything is drawn, so that small and big windows show as much. */
export let zoom = 1;
let pixelRatio = 1;

/** The point on the ground in the middle of the screen. */
export const camera = { x: 0, y: 0 };

/** Fits the canvas to the window. Called whenever its size changes. */
export function resizeCanvas() {
  pixelRatio = Math.min(devicePixelRatio || 1, 2);
  viewWidth = innerWidth || 1;
  viewHeight = innerHeight || 1;
  canvas.width = viewWidth * pixelRatio;
  canvas.height = viewHeight * pixelRatio;
  zoom = clamp(Math.min(viewWidth / 860, viewHeight / 560), 0.62, 1.5);
}

/** Where a point on the ground is on screen, or a point the given height above it. */
export function toScreen(x: number, y: number, height = 0): Point {
  const dx = x - camera.x;
  const dy = y - camera.y;
  return [
    (dx - dy) * ISO_SCALE_X * zoom + viewWidth / 2,
    (dx + dy) * ISO_SCALE_Y * zoom + viewHeight / 2 - height * zoom,
  ];
}

interface Margins {
  side: number;
  top: number;
  bottom: number;
}

/** Whether a place on screen is within view, or outside it by no more than the margins. */
export function isOnScreen([x, y]: Point, { side, top, bottom }: Margins) {
  return x >= -side && x <= viewWidth + side && y >= -top && y <= viewHeight + bottom;
}

/** From here on, draw in ground coordinates, or on a flat plane the given depth below it. */
export function useGroundTransform(depth = 0) {
  const scale = pixelRatio * zoom;
  context.setTransform(
    scale * ISO_SCALE_X,
    scale * ISO_SCALE_Y,
    -scale * ISO_SCALE_X,
    scale * ISO_SCALE_Y,
    pixelRatio * (viewWidth / 2 - (camera.x - camera.y) * ISO_SCALE_X * zoom),
    pixelRatio * (viewHeight / 2 - (camera.x + camera.y) * ISO_SCALE_Y * zoom + depth * zoom),
  );
}

/** From here on, draw in screen coordinates. */
export function useScreenTransform() {
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
}
