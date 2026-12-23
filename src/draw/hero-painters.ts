/**
 * What each class looks like. Those from the causeway are small hooded figures in robes, each with
 * its own colors and tool. Those from the mines stand on legs, and each has a shape of its own.
 *
 * Everyone looks to the right. The game mirrors them when they walk to the left.
 */
import type { ClassId } from '../types/index.ts';
import { TAU } from '../core/utils.ts';
import { drawBarrel, drawBell, drawPrism, type SpriteContext } from './blocks.ts';

const WOOD_COLOR = '#5b3a22';

/** A hood with a dark face and two bright eyes. The opening can have a rim of another color. */
function paintHood(context: SpriteContext, color: string, rimColor?: string) {
  drawPrism(context, 0, -24, 9, 13, color, 0.75);
  if (rimColor) {
    context.fillStyle = rimColor;
    context.beginPath();
    context.ellipse(-1, -27, 6.8, 7, 0, 0, TAU);
    context.fill();
  }
  context.fillStyle = '#2a1410';
  context.beginPath();
  context.ellipse(-1, -27, 5, 5, 0, 0, TAU);
  context.fill();
  context.fillStyle = '#ffe9b0';
  context.fillRect(-4, -29, 2.4, 3.4);
  context.fillRect(1, -28, 2.4, 3.4);
}

function paintHoodedFigure(context: SpriteContext, robeColor: string, hoodColor: string) {
  drawPrism(context, 0, 0, 13, 26, robeColor, 0.6);
  paintHood(context, hoodColor);
}

/** Like the others, but with fur along the hem and around the neck and face. */
function paintFurCoat(context: SpriteContext, coatColor: string, furColor: string) {
  drawPrism(context, 0, 0, 13.5, 5, furColor, 0.95);
  drawPrism(context, 0, -4, 12, 22, coatColor, 0.62);
  // before the hood, which then sits inside the collar
  drawPrism(context, 0, -19, 11, 6, furColor, 0.85);
  paintHood(context, coatColor, furColor);
}

/** A pole held upright at the figure's side. */
function paintPole(context: SpriteContext, height: number) {
  context.fillStyle = WOOD_COLOR;
  context.fillRect(14, -height, 2.5, height);
}

function paintScytheBlade(context: SpriteContext) {
  context.beginPath();
  context.moveTo(18, -52);
  context.quadraticCurveTo(-4, -60, -17, -40);
  context.quadraticCurveTo(-2, -50, 18, -45);
  context.closePath();
  context.fillStyle = '#eef4ef';
  context.fill();
  context.strokeStyle = '#6d7f78';
  context.lineWidth = 1.2;
  context.stroke();
}

/** A bell that hangs from a hook at the top of the pole. */
function paintHangingBell(context: SpriteContext) {
  context.fillStyle = WOOD_COLOR;
  context.fillRect(14, -50, 12, 2.5);
  context.save();
  context.translate(24, -32);
  context.scale(0.6, 0.6);
  drawBell(context, '#d99a35', '#ffd98a');
  context.restore();
}

// ---------- from the mines ----------

/** Two legs with boots, seen from above at an angle, so that the right one is a little lower. */
function paintLegs(
  context: SpriteContext,
  { spread, width, height }: { spread: number; width: number; height: number },
  legColor: string,
  bootColor: string,
) {
  for (const [side, drop] of [
    [-1, 0],
    [1, 2],
  ]) {
    drawPrism(context, side * spread, drop, width * 1.25, 5, bootColor, 0.95);
    drawPrism(context, side * spread, drop - 5, width, height - 5, legColor, 0.95);
  }
}

/** Two bright eyes in the shade of a helmet or a mask. */
function paintEyes(context: SpriteContext, x: number, y: number) {
  context.fillStyle = '#ffe9b0';
  context.fillRect(x - 5, y, 2.6, 3.2);
  context.fillRect(x + 1, y + 1, 2.6, 3.2);
}

/** A keg nearly as big as whoever carries it, with a fuse that is always burning. */
function paintKegOnBack(context: SpriteContext) {
  context.save();
  context.translate(-13, -8);
  context.scale(1.45, 1.3);
  drawBarrel(context);
  context.restore();
}

/** Short and wide, with goggles. */
function paintSapper(context: SpriteContext) {
  paintKegOnBack(context);
  paintLegs(context, { spread: 7, width: 5, height: 9 }, '#25705f', '#3b2a22');
  drawPrism(context, 2, -7, 15, 17, '#3fc2a6', 0.9);
  drawPrism(context, 2, -12, 15.4, 4, '#5b3a22', 0.98); // a belt
  drawPrism(context, 3, -23, 9.5, 10, '#e8c9a0', 0.95);
  drawPrism(context, 3, -31, 11, 7, '#25705f', 0.55); // a leather cap
  context.fillStyle = '#5b3a22';
  context.fillRect(-7, -31, 20, 3);
  for (const x of [1, 10]) {
    paintCircle(context, x, -28.5, 4.6, '#ffd98a');
    paintCircle(context, x, -28.5, 3, '#17363a');
    context.fillStyle = '#c9f6ff';
    context.fillRect(x, -30.5, 1.8, 1.8);
  }
}

function paintCircle(context: SpriteContext, x: number, y: number, radius: number, color: string) {
  context.fillStyle = color;
  context.beginPath();
  context.arc(x, y, radius, 0, TAU);
  context.fill();
}

/** Carried over the shoulder, with its head behind the back. */
function paintShoulderedPickaxe(context: SpriteContext) {
  context.lineCap = 'round';
  context.strokeStyle = WOOD_COLOR;
  context.lineWidth = 3.4;
  context.beginPath();
  context.moveTo(15, -15);
  context.lineTo(-23, -47);
  context.stroke();
  for (const [color, lineWidth] of [
    ['#4d5a66', 7],
    ['#e4ecf5', 4],
  ] as const) {
    context.strokeStyle = color;
    context.lineWidth = lineWidth;
    context.beginPath();
    context.moveTo(-31, -30);
    context.quadraticCurveTo(-32, -54, -9, -57);
    context.stroke();
  }
}

/** Tall and broad in the shoulders, with a beard and a lamp on the helmet. */
function paintDelver(context: SpriteContext) {
  paintLegs(context, { spread: 6, width: 5, height: 16 }, '#3d4f8a', '#2b2119');
  drawPrism(context, -16, -13, 4.5, 15, '#f3ead8', 1.1); // the arm at the back
  drawPrism(context, 0, -14, 9, 17, '#3d4f8a', 1.5);
  drawPrism(context, 0, -26, 14.5, 7, '#f3ead8', 0.85); // shoulders
  paintShoulderedPickaxe(context);
  drawPrism(context, 15, -11, 4.5, 15, '#f3ead8', 1.1);
  drawPrism(context, 2, -33, 8, 11, '#e8c9a0', 0.95);
  context.fillStyle = '#ff8a4a';
  context.beginPath();
  context.moveTo(-5, -37);
  context.quadraticCurveTo(-4, -22, 6, -16);
  context.quadraticCurveTo(13, -23, 12, -38);
  context.quadraticCurveTo(5, -31, -5, -37);
  context.fill();
  drawPrism(context, 2, -43, 12, 3, '#d9c27a', 0.95);
  drawPrism(context, 1, -46, 9, 7, '#ffe9b0', 0.6);
  context.fillStyle = '#4a2f22';
  context.fillRect(-2, -40.5, 13, 5.5);
  paintEyes(context, 5.5, -39.5);
  paintCircle(context, 8, -47, 6, '#fff6d8aa');
  paintCircle(context, 8, -47, 2.8, '#ffffff');
}

/** Thin legs, a feathered coat and a hood with a beak. */
function paintCanary(context: SpriteContext) {
  context.strokeStyle = '#ff9a5a';
  context.lineWidth = 2.6;
  context.lineCap = 'round';
  for (const [x, foot] of [
    [-4, 1],
    [4, 3],
  ]) {
    context.beginPath();
    context.moveTo(x, -16);
    context.lineTo(x, foot);
    context.moveTo(x - 3, foot + 3);
    context.lineTo(x, foot);
    context.lineTo(x + 5, foot + 1);
    context.stroke();
  }
  // tail feathers, behind the coat
  for (const [endX, endY, color] of [
    [-21, -7, '#d9c94e'],
    [-23, -13, '#f4e66e'],
    [-21, -19, '#fff3a0'],
  ] as const) {
    context.strokeStyle = color;
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(-6, -18);
    context.lineTo(endX, endY);
    context.stroke();
  }
  drawPrism(context, 0, -13, 10.5, 17, '#f4e66e', 0.72);
  drawPrism(context, 4, -13, 6, 13, '#fffbe0', 0.7); // a pale belly
  drawPrism(context, 0, -29, 8.5, 12, '#fff3a0', 0.7);
  // a crest, swept back
  context.fillStyle = '#f4e66e';
  context.beginPath();
  context.moveTo(3, -42);
  context.lineTo(-6, -53);
  context.lineTo(-6, -41);
  context.fill();
  for (const [x, y] of [
    [-2, -35],
    [5, -36],
  ]) {
    paintCircle(context, x, y, 2.4, '#1d2a30');
    context.fillStyle = '#ffffff';
    context.fillRect(x, y - 1.4, 1.5, 1.5);
  }
  context.fillStyle = '#ff9a5a';
  context.beginPath();
  context.moveTo(5, -34);
  context.lineTo(15, -29);
  context.lineTo(2, -29.5);
  context.fill();
  paintCarriedLantern(context);
}

/** A lantern on a bent pole, held up ahead. */
function paintCarriedLantern(context: SpriteContext) {
  context.strokeStyle = WOOD_COLOR;
  context.lineWidth = 2.6;
  context.beginPath();
  context.moveTo(9, -8);
  context.lineTo(17, -50);
  context.quadraticCurveTo(19, -57, 26, -54);
  context.stroke();
  paintCircle(context, 26, -43, 12, '#ffffff55');
  drawPrism(context, 26, -38, 5, 10, '#fffbe0', 0.9);
  drawPrism(context, 26, -48, 5.6, 3, '#4d5a66', 0.5);
  drawPrism(context, 26, -36, 5.6, 2.5, '#4d5a66', 0.95);
}

export const HERO_PAINTERS: Record<ClassId, (context: SpriteContext) => void> = {
  lamplighter(context) {
    paintHoodedFigure(context, '#ff6b4a', '#f3ead8');
    paintPole(context, 40);
    drawPrism(context, 15, -38, 4.5, 9, '#ffd98a', 0.8);
  },
  reaper(context) {
    paintHoodedFigure(context, '#a9cc4f', '#4a5a34');
    paintPole(context, 50);
    paintScytheBlade(context);
  },
  ringer(context) {
    paintHoodedFigure(context, '#f3ead8', '#e0a02e');
    paintPole(context, 50);
    paintHangingBell(context);
  },
  winterling(context) {
    paintFurCoat(context, '#8fd3ee', '#ffffff');
    paintPole(context, 38);
    drawPrism(context, 15, -34, 5, 9, '#c9f1ff', 1);
    drawPrism(context, 15, -43, 5, 13, '#c9f1ff', 0.05);
  },
  sapper: paintSapper,
  delver: paintDelver,
  canary: paintCanary,
};
