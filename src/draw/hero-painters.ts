/** What each class looks like: the same small hooded figure, with its own colors and tool. */
import type { ClassId } from '../types/index.ts';
import { TAU } from '../core/utils.ts';
import { drawBell, drawPrism, type SpriteContext } from './blocks.ts';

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
};
