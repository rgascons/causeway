/** The simple shapes that characters and scenery are built from. */
import type { Point } from '../types/index.ts';
import { clamp, TAU } from '../core/utils.ts';

/** Sprites are painted on small canvases of their own, so the context is always passed along. */
export type SpriteContext = CanvasRenderingContext2D;

/** Makes a color like `#aabbcc` lighter (up to 1) or darker (down to -1). */
export function shadeColor(color: string, amount: number) {
  const channels = [1, 3, 5].map((start) => {
    const channel = parseInt(color.slice(start, start + 2), 16);
    const shaded = amount > 0 ? channel + (255 - channel) * amount : channel * (1 + amount);
    return Math.floor(clamp(shaded, 0, 255));
  });
  return `#${channels.map((channel) => channel.toString(16).padStart(2, '0')).join('')}`;
}

/**
 * A square block seen from above at an angle, with light from the upper left. Everything is built
 * from these. `taper` is the width of its top compared to its base.
 */
export function drawPrism(
  context: SpriteContext,
  x: number,
  y: number,
  halfWidth: number,
  height: number,
  color: string,
  taper = 1,
) {
  const topHalfWidth = halfWidth * taper;
  const fillFace = (corners: Point[], faceColor: string) => {
    context.beginPath();
    corners.forEach(([cornerX, cornerY], index) => {
      if (index === 0) {
        context.moveTo(x + cornerX, y + cornerY);
      } else {
        context.lineTo(x + cornerX, y + cornerY);
      }
    });
    context.closePath();
    context.fillStyle = faceColor;
    context.fill();
  };
  fillFace(
    [
      [-halfWidth, 0],
      [0, halfWidth / 2],
      [0, topHalfWidth / 2 - height],
      [-topHalfWidth, -height],
    ],
    color,
  );
  fillFace(
    [
      [halfWidth, 0],
      [0, halfWidth / 2],
      [0, topHalfWidth / 2 - height],
      [topHalfWidth, -height],
    ],
    shadeColor(color, -0.32),
  );
  fillFace(
    [
      [-topHalfWidth, -height],
      [0, topHalfWidth / 2 - height],
      [topHalfWidth, -height],
      [0, -topHalfWidth / 2 - height],
    ],
    shadeColor(color, 0.28),
  );
}

/** Two bright eyes, the right one a little lower because everyone is seen at an angle. */
export function drawEyes(context: SpriteContext, x: number, y: number, size: number) {
  context.fillStyle = '#fff3c4';
  context.fillRect(x - size * 1.6, y, size * 1.4, size * 1.5);
  context.fillRect(x + size * 1.6, y + size * 0.3, size * 1.4, size * 1.5);
}

/** A bell that hangs with its rim at the origin. */
export function drawBell(context: SpriteContext, bodyColor: string, rimColor: string) {
  context.fillStyle = bodyColor;
  context.beginPath();
  context.moveTo(-15, 0);
  context.quadraticCurveTo(-9, -8, -9, -17);
  context.quadraticCurveTo(0, -30, 9, -17);
  context.quadraticCurveTo(9, -8, 15, 0);
  context.closePath();
  context.fill();
  context.fillStyle = rimColor;
  context.fillRect(-15, -3, 30, 4);
}

/** A wooden barrel of powder with brass bands and a burning fuse. */
export function drawBarrel(context: SpriteContext) {
  const traceBody = () => {
    context.beginPath();
    context.moveTo(-10, -24);
    context.quadraticCurveTo(-16, -12, -10, 0);
    context.quadraticCurveTo(0, 7, 10, 0);
    context.quadraticCurveTo(16, -12, 10, -24);
    context.closePath();
  };
  traceBody();
  context.fillStyle = '#a8683a';
  context.fill();
  // its shaded side
  context.save();
  traceBody();
  context.clip();
  context.fillStyle = '#6f4023';
  context.fillRect(3, -30, 20, 40);
  context.strokeStyle = '#ffd98a';
  context.lineWidth = 3;
  for (const y of [-18, -4]) {
    context.beginPath();
    context.moveTo(-16, y - 2);
    context.quadraticCurveTo(0, y + 7, 16, y - 2);
    context.stroke();
  }
  context.restore();
  context.fillStyle = '#c98a55';
  context.beginPath();
  context.ellipse(0, -24, 10, 5, 0, 0, TAU);
  context.fill();
  context.strokeStyle = '#e8dcc4';
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(0, -24);
  context.quadraticCurveTo(0, -34, 7, -34);
  context.stroke();
  context.fillStyle = '#ffb04a';
  context.beginPath();
  context.arc(7, -34, 3.2, 0, TAU);
  context.fill();
}
