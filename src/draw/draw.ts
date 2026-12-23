/** Draws one frame, from the ground up. */
import { context } from '../core/dom.ts';
import { hypot, randomBetween, TAU } from '../core/utils.ts';
import { TILESETS } from '../data/tiles.ts';
import { state } from '../game/state.ts';
import { pointerStick } from '../input.ts';
import { drawActors } from './actors.ts';
import { drawAir, drawNight } from './air.ts';
import { drawGround } from './ground.ts';
import { drawLabels } from './labels.ts';
import { fillCircle } from './shapes.ts';
import { camera, useScreenTransform, viewHeight, viewWidth } from './view.ts';

const STICK_RADIUS = 44;
/** The edges of the screen turn red below this share of health. */
const LOW_HEALTH = 0.3;

function drawBackground() {
  const [topColor, bottomColor] = TILESETS[state.route.tile].waterColors;
  const gradient = context.createLinearGradient(0, 0, 0, viewHeight);
  gradient.addColorStop(0, topColor);
  gradient.addColorStop(1, bottomColor);
  context.fillStyle = gradient;
  context.fillRect(0, 0, viewWidth, viewHeight);
}

function drawLowHealthWarning() {
  if (state.hero.health >= state.totals.maxHealth * LOW_HEALTH || state.isOver) {
    return;
  }
  const x = viewWidth / 2;
  const y = viewHeight / 2;
  const innerRadius = Math.min(viewWidth, viewHeight) * 0.35;
  const outerRadius = Math.max(viewWidth, viewHeight) * 0.65;
  const gradient = context.createRadialGradient(x, y, innerRadius, x, y, outerRadius);
  gradient.addColorStop(0, '#c0201000');
  gradient.addColorStop(1, '#c02010aa');
  context.fillStyle = gradient;
  context.fillRect(0, 0, viewWidth, viewHeight);
}

/** On touch screens, shows where the finger went down and which way it pulls. */
function drawTouchStick() {
  if (!pointerStick?.isTouch) {
    return;
  }
  const { startX, startY, x, y } = pointerStick;
  const length = hypot(x - startX, y - startY) || 1;
  const pull = Math.min(length, STICK_RADIUS);
  context.globalAlpha = 0.4;
  context.strokeStyle = '#fff';
  context.lineWidth = 3;
  context.beginPath();
  context.arc(startX, startY, STICK_RADIUS, 0, TAU);
  context.stroke();
  const knobX = startX + ((x - startX) / length) * pull;
  const knobY = startY + ((y - startY) / length) * pull;
  fillCircle(knobX, knobY, 20, '#fff');
  context.globalAlpha = 1;
}

/** Draws the current state. `now` is in milliseconds, and drives small animations. */
export function draw(now: number) {
  useScreenTransform();
  context.globalAlpha = 1;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  drawBackground();

  // the shake moves the camera for this frame only
  const cameraX = camera.x;
  if (state.screenShake > 0 && !state.dialogActions) {
    camera.x += randomBetween(-state.screenShake, state.screenShake) * 0.6;
  }
  drawGround(now);
  drawActors(now);
  drawAir();
  drawNight();
  drawLabels();
  drawLowHealthWarning();
  drawTouchStick();
  camera.x = cameraX;
}
