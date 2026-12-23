/**
 * What every sprite looks like. Each function paints one with its feet at the origin, in map
 * units, where up is negative y. Most are drawn from back to front.
 */
import { TAU } from '../core/utils.ts';
import { drawEyes, drawPrism, shadeColor, type SpriteContext } from './blocks.ts';

/** A painter for each sprite. `color` is only used by those that come in several colors. */
export const SPRITE_PAINTERS = {
  grunt(context: SpriteContext, color: string) {
    drawPrism(context, 0, 0, 14, 20, color, 0.8);
    drawPrism(context, 0, -21, 10, 11, shadeColor(color, 0.12), 0.9);
    drawEyes(context, -3, -24, 2.3);
  },
  runner(context: SpriteContext, color: string) {
    drawPrism(context, 0, 0, 12, 9, color, 0.9);
    drawPrism(context, -7, -8, 4, 14, shadeColor(color, 0.1), 0.1);
    drawPrism(context, 7, -8, 4, 14, shadeColor(color, 0.1), 0.1);
    drawPrism(context, 0, -7, 8, 8, color, 0.7);
    drawEyes(context, -3, -9, 2);
  },
  brute(context: SpriteContext, color: string) {
    drawPrism(context, 0, 0, 24, 30, color, 0.95);
    drawPrism(context, -25, -12, 8, 18, shadeColor(color, -0.1), 1);
    drawPrism(context, 25, -12, 8, 18, shadeColor(color, -0.1), 1);
    drawPrism(context, 0, -31, 12, 12, shadeColor(color, 0.12), 0.9);
    drawPrism(context, -11, -39, 4, 16, '#e8dcc4', 0.1);
    drawPrism(context, 11, -39, 4, 16, '#e8dcc4', 0.1);
    drawEyes(context, -4, -34, 2.8);
  },
  acolyte(context: SpriteContext, color: string) {
    drawPrism(context, 0, 0, 11, 34, color, 0.5);
    drawPrism(context, 0, -32, 7, 12, shadeColor(color, 0.15), 0.6);
    drawEyes(context, -2, -38, 1.8);
    context.strokeStyle = '#3b2a22';
    context.lineWidth = 2.5;
    context.beginPath();
    context.moveTo(-14, 0);
    context.lineTo(-14, -44);
    context.stroke();
    context.fillStyle = '#ff7ad9';
    context.beginPath();
    context.arc(-14, -47, 4.5, 0, TAU);
    context.fill();
  },
  /** A hooded giant, bent under the great bell on his back. */
  boss(context: SpriteContext, color: string) {
    drawPrism(context, 0, 0, 25, 40, color, 0.95);
    drawPrism(context, -27, -8, 8, 34, shadeColor(color, -0.12), 1.1);
    drawPrism(context, 0, -41, 30, 20, shadeColor(color, 0.08), 0.8);
    paintBossBell(context);
    paintBossHood(context, shadeColor(color, -0.25));
    // the rope he carries the bell with
    context.strokeStyle = '#d8c9a0';
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(-28, -40);
    context.lineTo(26, -58);
    context.stroke();
  },
  hero(context: SpriteContext) {
    drawPrism(context, 0, 0, 13, 26, '#ff6b4a', 0.6);
    drawPrism(context, 0, -24, 9, 13, '#f3ead8', 0.75);
    context.fillStyle = '#2a1410';
    context.beginPath();
    context.ellipse(-1, -27, 5, 5, 0, 0, TAU);
    context.fill();
    context.fillStyle = '#ffe9b0';
    context.fillRect(-4, -29, 2.4, 3.4);
    context.fillRect(1, -28, 2.4, 3.4);
    context.fillStyle = '#5b3a22';
    context.fillRect(14, -40, 2.5, 40);
    drawPrism(context, 15, -38, 4.5, 9, '#ffd98a', 0.8);
  },
  column(context: SpriteContext) {
    drawPrism(context, 0, 2, 28, 10, '#c9c7b4');
    drawPrism(context, 0, -8, 19, 64, '#d9d6c3', 0.94);
    drawPrism(context, 3, -70, 17, 9, '#c2bfab', 0.7);
  },
  grave(context: SpriteContext) {
    drawPrism(context, 0, 2, 24, 7, '#7f8a7c');
    drawPrism(context, 0, -5, 15, 34, '#aeb5a4', 0.9);
    context.fillStyle = '#5e6a5f';
    context.fillRect(-9, -28, 3, 14);
    context.fillRect(-12, -24, 9, 3);
  },
  crystal(context: SpriteContext) {
    drawPrism(context, -11, 3, 11, 26, '#e3a9bd', 0.15);
    drawPrism(context, 12, 4, 9, 18, '#d695b4', 0.15);
    drawPrism(context, 0, 0, 14, 52, '#f3cfd8', 0.18);
  },
  crucible(context: SpriteContext) {
    drawPrism(context, 0, 3, 25, 8, '#3a3d45');
    drawPrism(context, 0, -5, 21, 26, '#565b66', 1.1);
    context.fillStyle = '#ff8a2e';
    context.beginPath();
    context.ellipse(0, -31, 18, 9, 0, 0, TAU);
    context.fill();
    context.fillStyle = '#ffd98a';
    context.beginPath();
    context.ellipse(-3, -32, 10, 4.5, 0, 0, TAU);
    context.fill();
  },
  chimney(context: SpriteContext) {
    drawPrism(context, 0, 8, 26, 30, '#4a4048');
    drawPrism(context, 0, -22, 17, 74, '#5c4d52', 0.85);
    drawPrism(context, 0, -94, 18, 8, '#7a5a50');
    context.fillStyle = '#ff9a3e';
    context.beginPath();
    context.ellipse(0, -102, 11, 5.5, 0, 0, TAU);
    context.fill();
  },
  stump(context: SpriteContext) {
    drawPrism(context, 0, 3, 23, 7, '#5a4530');
    drawPrism(context, 0, -3, 16, 20, '#7d5d3e', 0.9);
    drawPrism(context, 0, -23, 13, 2, '#c9a472', 1);
  },
  redtree(context: SpriteContext) {
    drawPrism(context, 0, 2, 8, 44, '#4a3626', 0.7);
    drawPrism(context, -20, -36, 24, 26, '#96392a', 0.7);
    drawPrism(context, 20, -40, 24, 26, '#a8452f', 0.7);
    drawPrism(context, 0, -52, 28, 34, '#c25a36', 0.6);
  },
  fire(context: SpriteContext) {
    drawPrism(context, 0, 2, 24, 6, '#5b5346');
    context.fillStyle = '#ff6b4a';
    context.beginPath();
    context.moveTo(-14, -4);
    context.quadraticCurveTo(-16, -24, 0, -46);
    context.quadraticCurveTo(16, -24, 14, -4);
    context.fill();
    context.fillStyle = '#ffd98a';
    context.beginPath();
    context.moveTo(-7, -4);
    context.quadraticCurveTo(-8, -16, 0, -28);
    context.quadraticCurveTo(8, -16, 7, -4);
    context.fill();
  },
  log(context: SpriteContext) {
    drawPrism(context, 0, 0, 24, 13, '#7a5334', 0.95);
    drawPrism(context, 0, -13, 18, 3, '#a9794f', 0.9);
  },
  stall(context: SpriteContext) {
    drawPrism(context, 0, 4, 40, 26, '#7a5334');
    drawPrism(context, -36, -4, 3, 72, '#5b3a22');
    drawPrism(context, 36, -4, 3, 72, '#5b3a22');
    drawPrism(context, 0, -26, 11, 22, '#3d6a63', 0.7);
    drawPrism(context, 0, -47, 8, 11, '#e8c9a0', 0.9);
    drawEyes(context, -2, -52, 1.8);
    drawPrism(context, 0, -72, 50, 13, '#c8442e', 0.72);
    drawPrism(context, 0, -85, 34, 8, '#f3ead8', 0.4);
  },
  tree(context: SpriteContext) {
    context.strokeStyle = '#23201f';
    context.lineCap = 'round';
    const drawBranch = (x: number, y: number, angle: number, length: number, thickness: number) => {
      const endX = x + Math.cos(angle) * length;
      const endY = y + Math.sin(angle) * length;
      context.lineWidth = thickness;
      context.beginPath();
      context.moveTo(x, y);
      context.quadraticCurveTo((x + endX) / 2 + thickness, (y + endY) / 2, endX, endY);
      context.stroke();
      if (thickness > 2) {
        drawBranch(endX, endY, angle - 0.55, length * 0.68, thickness * 0.6);
        drawBranch(endX, endY, angle + 0.45, length * 0.72, thickness * 0.6);
      }
    };
    drawBranch(0, 0, -1.65, 46, 11);
  },
  arch(context: SpriteContext, color: string) {
    drawPrism(context, -34, 17, 14, 84, color, 0.95);
    drawPrism(context, 34, -17, 14, 96, color, 0.95);
    context.strokeStyle = shadeColor(color, 0.1);
    context.lineWidth = 17;
    context.beginPath();
    context.moveTo(-34, -64);
    context.quadraticCurveTo(-26, -122, -2, -124);
    context.stroke();
  },
};

function paintBossBell(context: SpriteContext) {
  context.save();
  context.translate(17, -44);
  context.rotate(0.16);
  context.fillStyle = '#7a5a1e';
  context.beginPath();
  context.moveTo(-31, 8);
  context.quadraticCurveTo(-19, -8, -20, -34);
  context.quadraticCurveTo(0, -66, 20, -34);
  context.quadraticCurveTo(19, -8, 31, 8);
  context.closePath();
  context.fill();

  // its lit side, and the rim
  context.fillStyle = '#c4933a';
  context.beginPath();
  context.moveTo(-29, 6);
  context.quadraticCurveTo(-18, -9, -18, -34);
  context.quadraticCurveTo(-4, -60, 4, -50);
  context.quadraticCurveTo(-4, -20, 2, 6);
  context.closePath();
  context.fill();
  context.fillStyle = '#e9c26a';
  context.fillRect(-31, 4, 62, 6);

  // a crack
  context.strokeStyle = '#4f8f80';
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(8, -40);
  context.lineTo(3, -28);
  context.lineTo(11, -18);
  context.lineTo(7, -6);
  context.stroke();
  context.restore();
}

function paintBossHood(context: SpriteContext, color: string) {
  drawPrism(context, -13, -50, 14, 20, color, 0.55);
  context.fillStyle = '#081716';
  context.beginPath();
  context.ellipse(-15, -55, 8, 9, 0, 0, TAU);
  context.fill();
  context.fillStyle = '#ff9a4a';
  context.fillRect(-20, -57, 4, 5);
  context.fillRect(-13, -56, 4, 5);
}
