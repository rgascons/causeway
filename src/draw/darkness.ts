/** The dark of a tunnel. Whatever glows makes a hole in it, and eyes are painted on top. */
import type { Enemy, Position, Ride } from '../types/index.ts';
import { context } from '../core/dom.ts';
import { TAU } from '../core/utils.ts';
import { lanternRadius } from '../game/lantern.ts';
import { state } from '../game/state.ts';
import { TRAIN_HALF_LENGTH } from '../world/train.ts';
import { tunnelDarkness } from '../world/tunnel.ts';
import { fillCircle } from './shapes.ts';
import { isOnScreen, toScreen, viewHeight, viewWidth, zoom } from './view.ts';

const HERO_LIGHT = 165;
const DARKNESS_COLOR = '#05060a';
const MAX_DARKNESS = 0.955;
/** The darkness is painted this much smaller than the screen, which nobody can tell. */
const RESOLUTION = 0.5;

let cachedCanvas: HTMLCanvasElement | null = null;

function getCanvas() {
  cachedCanvas ??= document.createElement('canvas');
  const width = Math.ceil(viewWidth * RESOLUTION);
  const height = Math.ceil(viewHeight * RESOLUTION);
  if (cachedCanvas.width !== width || cachedCanvas.height !== height) {
    cachedCanvas.width = width;
    cachedCanvas.height = height;
  }
  return cachedCanvas;
}

interface Light extends Position {
  radius: number;
  /** From 0 to 1. */
  strength: number;
}

/** Everything that glows, or that the player has to see to have a chance. */
function collectLights(ride: Ride): Light[] {
  const lights: Light[] = [];
  const add = ({ x, y }: Position, radius: number, strength = 1) => {
    lights.push({ x, y, radius, strength });
  };
  const { hero } = state;
  add(hero, state.powers.lantern ? lanternRadius() * 1.5 : HERO_LIGHT);
  add({ x: 0, y: -TRAIN_HALF_LENGTH }, 260, 0.75); // the furnace
  state.firePatches.forEach((patch) => add(patch, patch.radius * 2.4, 0.9));
  state.shots.forEach((shot) => add(shot, 75, 0.8));
  state.orbs.forEach((orb) => add(orb, 75, 0.8));
  state.wisps.forEach((wisp) => add(wisp, 120, 0.8));
  state.pickaxes.forEach((pickaxe) => add(pickaxe, 60, 0.7));
  state.telegraphs.forEach((telegraph) => add(telegraph, telegraph.radius * 1.4));
  ride.beams.forEach(({ y, startX, endX }) => {
    for (let x = startX + 40; x < endX; x += 80) {
      add({ x, y }, 95, 0.9);
    }
  });
  for (const effect of state.effects) {
    if (effect.kind === 'ring' || effect.kind === 'bell') {
      add(effect, effect.radius * 1.3, 0.8);
    } else if (effect.kind === 'arc') {
      effect.points.forEach(([x, y]) => add({ x, y }, 80, 0.8));
    }
  }
  state.enemies.forEach((enemy) => addLightsOf(enemy, add));
  return lights;
}

/** Attacks are always lit, so that the dark hides monsters but never a hit. */
function addLightsOf(enemy: Enemy, add: (place: Position, radius: number, share?: number) => void) {
  if (enemy.leap && enemy.leap.type.landingRadius > 0) {
    add(enemy.leap, enemy.leap.type.landingRadius * 1.7);
  }
  if (enemy.elite) {
    add(enemy, 95, 0.8);
  } else if (enemy.kind === 'lampkeeper') {
    add(enemy, 190, 0.8);
  } else if (enemy.kind === 'powderCarrier' || enemy.castSeconds > 0) {
    add(enemy, 70, 0.7);
  }
  const { hook } = enemy;
  if (hook) {
    const { directionX, directionY } = hook;
    for (let distance = 0; distance <= 400; distance += 80) {
      add({ x: enemy.x + directionX * distance, y: enemy.y + directionY * distance }, 85);
    }
  }
  const cord = enemy.elite && enemy.cord?.owner === enemy ? enemy.cord : null;
  if (cord && cord.phase !== 'slack') {
    const isAlone = cord.phase === 'windUp' || cord.phase === 'lash';
    add(isAlone ? enemy : { x: cord.centerX, y: cord.centerY }, 230);
  }
}

function drawEyes(enemy: Enemy, darkness: number) {
  if (enemy.isBuried) {
    return;
  }
  const height = (enemy.kind === 'runner' ? 13 : 30) * enemy.scale;
  const [x, y] = toScreen(enemy.x, enemy.y, height);
  if (!isOnScreen([x, y], { side: 20, top: 20, bottom: 20 })) {
    return;
  }
  context.globalAlpha = darkness;
  for (const offset of [-4, 4]) {
    fillCircle(x + offset * zoom, y, 5 * zoom, '#ff9a3d44');
    fillCircle(x + offset * zoom, y, 2.2 * zoom, '#ffe9a8');
  }
  context.globalAlpha = 1;
}

/** Covers everything but the lights, and then shows who is out there. */
export function drawDarkness(ride: Ride) {
  const darkness = tunnelDarkness(ride);
  if (darkness <= 0) {
    return;
  }
  const canvas = getCanvas();
  const dark = canvas.getContext('2d')!;
  dark.setTransform(RESOLUTION, 0, 0, RESOLUTION, 0, 0);
  dark.globalCompositeOperation = 'copy';
  dark.globalAlpha = 1;
  dark.fillStyle = DARKNESS_COLOR;
  dark.fillRect(0, 0, viewWidth, viewHeight);
  dark.globalCompositeOperation = 'destination-out';
  for (const { x, y, radius, strength } of collectLights(ride)) {
    const [screenX, screenY] = toScreen(x, y, 12);
    const reach = radius * zoom;
    if (!isOnScreen([screenX, screenY], { side: reach, top: reach, bottom: reach })) {
      continue;
    }
    const gradient = dark.createRadialGradient(0, 0, reach * 0.3, 0, 0, reach);
    gradient.addColorStop(0, `rgba(0,0,0,${strength})`);
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    dark.save();
    dark.translate(screenX, screenY);
    dark.scale(1, 0.72); // light on the floor is flat, but it also reaches up a little
    dark.fillStyle = gradient;
    dark.beginPath();
    dark.arc(0, 0, reach, 0, TAU);
    dark.fill();
    dark.restore();
  }
  context.globalAlpha = darkness * MAX_DARKNESS;
  context.drawImage(canvas, 0, 0, viewWidth, viewHeight);
  context.globalAlpha = 1;
  state.enemies.forEach((enemy) => drawEyes(enemy, darkness));
}
