/** Small drawing helpers that work with the current transform of the canvas. */
import type { Point } from '../types/index.ts';
import { context } from '../core/dom.ts';
import { TAU } from '../core/utils.ts';

/** A plain circle. */
export function fillCircle(x: number, y: number, radius: number, color: string) {
  context.fillStyle = color;
  context.beginPath();
  context.arc(x, y, radius, 0, TAU);
  context.fill();
}

/** A circle that can be filled, outlined, or both. */
export function drawDisc(
  x: number,
  y: number,
  radius: number,
  fill: string | null,
  stroke: string | null = null,
  lineWidth = 3,
) {
  context.beginPath();
  context.arc(x, y, radius, 0, TAU);
  if (fill) {
    context.fillStyle = fill;
    context.fill();
  }
  if (stroke) {
    context.strokeStyle = stroke;
    context.lineWidth = lineWidth;
    context.stroke();
  }
}

/** Part of a circle's outline. */
export function strokeArc(
  x: number,
  y: number,
  radius: number,
  startAngle: number,
  endAngle: number,
  color: string,
  lineWidth: number,
) {
  context.beginPath();
  context.arc(x, y, radius, startAngle, endAngle);
  context.strokeStyle = color;
  context.lineWidth = lineWidth;
  context.stroke();
}

/** A slice of a circle, from its middle to its edge. */
export function traceSlice(
  x: number,
  y: number,
  radius: number,
  startAngle: number,
  endAngle: number,
) {
  context.beginPath();
  context.moveTo(x, y);
  context.arc(x, y, radius, startAngle, endAngle);
}

/** A straight line between two points. */
export function strokeLine(from: Point, to: Point, color: string, lineWidth: number) {
  context.strokeStyle = color;
  context.lineWidth = lineWidth;
  context.beginPath();
  context.moveTo(...from);
  context.lineTo(...to);
  context.stroke();
}

/** A filled shape with the given corners. */
export function fillPolygon(corners: readonly Point[], color: string) {
  context.beginPath();
  corners.forEach(([x, y], index) => {
    if (index === 0) {
      context.moveTo(x, y);
    } else {
      context.lineTo(x, y);
    }
  });
  context.closePath();
  context.fillStyle = color;
  context.fill();
}

/** Draws something with its own origin and scale, and then restores the canvas. */
export function drawAt([x, y]: Point, scale: number, paint: () => void) {
  context.save();
  context.translate(x, y);
  context.scale(scale, scale);
  paint();
  context.restore();
}

/** An unlit look for text on any background: a dark outline under the letters. */
export function drawOutlinedText(
  text: string,
  x: number,
  y: number,
  color: string,
  outlineWidth: number,
) {
  context.lineWidth = outlineWidth;
  context.strokeStyle = '#0a1d1d';
  context.strokeText(text, x, y);
  context.fillStyle = color;
  context.fillText(text, x, y);
}
