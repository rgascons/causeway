/** The floor and everything painted on it: the path, warnings, fire, rings and shadows. */
import type {
  Enemy,
  MoltenStream,
  MonsterKind,
  Point,
  Ride,
  Shrine,
  Station,
  Telegraph,
  Tileset,
} from '../types/index.ts';
import { context } from '../core/dom.ts';
import { clamp, TAU } from '../core/utils.ts';
import { MODIFIERS } from '../data/modifiers.ts';
import { TILESETS } from '../data/tiles.ts';
import { isExitOpen } from '../enemies/boss.ts';
import { isLitLamp, LAMPLIGHT_RADIUS } from '../enemies/lamplight.ts';
import { POWDER_COLOR } from '../enemies/powder.ts';
import { PLATE_COLOR } from '../game/combat.ts';
import { reaperPullRadius } from '../game/evolutions.ts';
import { lanternRadius, wispRadius } from '../game/lantern.ts';
import { smokeRadius } from '../game/powers.ts';
import { rideOnTrain, state } from '../game/state.ts';
import { SHRINE_CHARGE_SECONDS, SHRINE_RADIUS } from '../world/goals.ts';
import { streamState } from '../world/streams.ts';
import { RIVAL_GROUND, RIVAL_X } from '../world/rival-train.ts';
import {
  drawCannonCircle,
  drawLandings,
  drawLooseWagon,
  drawPlanks,
  drawRival,
  drawShellWarnings,
  drawStation as drawStationPlatform,
  drawWagonFire,
} from './beside-train.ts';
import { drawBossGround } from './boss.ts';
import { drawDisc, strokeArc, strokeLine, traceSlice } from './shapes.ts';
import { drawSprite, getSprite } from './sprites.ts';
import { drawTurntable, isAtSummit } from './summit.ts';
import { floorPatternOf } from './tiles.ts';
import {
  drawBeamShadows,
  drawBendSigns,
  drawCouplings,
  drawFurnaceGlow,
  drawMagnet,
  drawTrack,
  drawWheels,
} from './train.ts';
import { drawYellowWarnings } from './yellows.ts';
import {
  isOnScreen,
  toScreen,
  useGroundTransform,
  useScreenTransform,
  viewHeight,
  viewWidth,
  zoom,
} from './view.ts';

interface WarningStyle {
  /** Under the whole spot. */
  shade: string;
  outline: string;
  outlineWidth: number;
  /** Grows from the middle until it lands. */
  fill: string;
}

/** Every kind of warning has its own look, so the player can tell where a hit will come from. */
const WARNING_STYLES = {
  slam: { shade: '#5a0f0a55', outline: '#fff3e0', outlineWidth: 4, fill: '#ff3b2a99' },
  bell: { shade: '#06343466', outline: '#7fd6c8', outlineWidth: 4, fill: '#12968abb' },
  powder: { shade: '#5a2a0a44', outline: POWDER_COLOR, outlineWidth: 4, fill: '#ff8a2e77' },
  rock: { shade: '#14101a66', outline: '#c9bfd6', outlineWidth: 4, fill: '#8f82a0aa' },
  /** Runners leap often and hurt least, so theirs stay in the background. */
  runner: { shade: '#3a1a1433', outline: '#f0c9a888', outlineWidth: 2, fill: '#b8604a77' },
} satisfies Record<string, WarningStyle>;

/** Marks a spot where something is about to land. It fills up until it does. */
export function drawWarning(
  x: number,
  y: number,
  radius: number,
  fraction: number,
  kind: keyof typeof WARNING_STYLES = 'slam',
) {
  const { shade, outline, outlineWidth, fill } = WARNING_STYLES[kind];
  drawDisc(x, y, radius, shade, outline, outlineWidth);
  drawDisc(x, y, radius * fraction, fill);
}

// ---------- the path ----------

/** How far below the floor each layer of the path reaches. Wagons are flat, to show their wheels. */
const SLAB_DEPTHS = [52, 38, 18];
const WAGON_DEPTHS = [32, 26, 11];

/** Paints all of the ground in one style, widened by a margin. */
function strokeGround(style: string | CanvasPattern, margin: number) {
  context.strokeStyle = style;
  // the second train has a deck of its own look, see beside-train.ts
  const ground = state.map.ground.filter((capsule) => !RIVAL_GROUND.includes(capsule));
  for (const { startX, startY, endX, endY, radius } of ground) {
    const halfWidth = radius + margin;
    const start = toScreen(startX, startY);
    const end = toScreen(endX, endY);
    const reach = halfWidth * zoom + 60;
    const isVisible =
      Math.max(start[0], end[0]) >= -reach &&
      Math.min(start[0], end[0]) <= viewWidth + reach &&
      Math.max(start[1], end[1]) >= -reach &&
      Math.min(start[1], end[1]) <= viewHeight + reach;
    if (!isVisible) {
      continue;
    }
    context.lineWidth = halfWidth * 2;
    context.beginPath();
    context.moveTo(startX, startY);
    context.lineTo(endX + 0.01, endY); // a line of no length would not be drawn
    context.stroke();
  }
}

function drawLilyPads({ lilyPadColors, isUnderground }: Tileset) {
  const [largeColor, smallColor, shadowColor] = lilyPadColors;
  for (const { kind, x, y, scale } of state.map.decorations) {
    if (kind !== 'pad' || !isOnScreen(toScreen(x, y), { side: 60, top: 60, bottom: 60 })) {
      continue;
    }
    drawDisc(x + 6, y + 6, 24 * scale, shadowColor);
    const color = scale > 1 ? largeColor : smallColor;
    if (isUnderground) {
      drawDisc(x, y, 24 * scale, color);
      continue;
    }
    traceSlice(x, y, 24 * scale, 0.4, TAU - 0.2);
    context.fillStyle = color;
    context.fill();
  }
}

/** The path is a thick slab: three layers from the bottom up, a rim, and the floor. */
function drawPath(now: number) {
  const tileset = TILESETS[state.route.tile];
  const [bottomColor, lowerColor, upperColor, rimColor] = tileset.slabColors;
  useGroundTransform();
  drawLilyPads(tileset);
  const ride = rideOnTrain();
  if (ride) {
    drawTrack(ride, RIVAL_X);
    drawRival(now, ride);
    drawTrack(ride);
    drawLooseWagon(now, ride);
    drawWheels(ride);
  }
  const [bottomDepth, lowerDepth, upperDepth] = ride ? WAGON_DEPTHS : SLAB_DEPTHS;
  useGroundTransform(bottomDepth);
  strokeGround(bottomColor, 16);
  useGroundTransform(lowerDepth);
  strokeGround(lowerColor, 4);
  useGroundTransform(upperDepth);
  strokeGround(upperColor, 4);
  useGroundTransform();
  strokeGround(rimColor, 4);
  strokeGround(floorPatternOf(tileset), -6);
  if (ride) {
    drawCouplings(ride);
    drawPlanks(now, ride);
    drawStationPlatform(now, ride);
    useGroundTransform();
  }
}

// ---------- places ----------

/** The outer ring of the arena glows and cracks until it falls. */
function drawCollapse(now: number) {
  const { map, bossFight } = state;
  if (!map.arena || !bossFight?.collapse) {
    return;
  }
  const { secondsLeft, totalSeconds, radius } = bossFight.collapse;
  const { arena } = map;
  const width = radius - arena.radius;
  const middle = arena.radius + width / 2;
  const urgency = 1 - secondsLeft / totalSeconds;
  const pulse = 0.55 + 0.45 * Math.sin((now / 1000) * (6 + urgency * 14));
  context.globalAlpha = 0.3 + 0.35 * urgency * pulse;
  drawDisc(arena.x, arena.y, middle, null, '#e2331c', width);
  context.globalAlpha = 1;
  drawDisc(arena.x, arena.y, arena.radius, null, '#fff3e0', 4);
  for (let index = 0; index < 20; index++) {
    const angle = index * 0.314 + 0.1;
    const wobble = angle + (index % 2 ? 0.05 : -0.05);
    strokeLine(
      [arena.x + Math.cos(angle) * arena.radius, arena.y + Math.sin(angle) * arena.radius],
      [arena.x + Math.cos(wobble) * radius, arena.y + Math.sin(wobble) * radius],
      '#0b080d',
      3 + urgency * 9,
    );
  }
}

/** The holes in the floor. The lower edge is wider, because they are seen from above. */
function drawHoles() {
  for (const { kind, x, y, radius } of state.map.obstacles) {
    if (kind === 'hole') {
      drawDisc(x, y, radius + 7, '#3a3038');
      drawDisc(x, y, radius, '#1d171f');
      drawDisc(x + 7, y + 7, radius - 11, '#060508');
    }
  }
}

/** Rings carved into the floor of the boss arena. */
function drawArena() {
  const { arena } = state.map;
  if (!arena) {
    return;
  }
  const { x, y, radius } = arena;
  drawDisc(x, y, radius - 34, null, '#0000002e', 10);
  drawDisc(x, y, radius - 52, null, '#ffffff30', 4);
  drawDisc(x, y, 150, '#00000014', '#0000002e', 8);
  for (let index = 0; index < 12; index++) {
    const angle = (index * TAU) / 12;
    const distance = radius - 86;
    drawDisc(x + Math.cos(angle) * distance, y + Math.sin(angle) * distance, 7, '#00000033');
  }
}

function drawExit(now: number) {
  if (!isExitOpen() || state.ride) {
    return;
  }
  const [x, y] = state.map.exit;
  drawDisc(x, y, 75, '#f3ead833', '#f3ead8', 5);
  drawDisc(x, y, 45 + Math.sin(now / 300) * 8, '#ffe9b0aa');
}

function drawStation({ kind, x, y, radius, isUsed }: Station, now: number) {
  if (kind === 'shop') {
    drawDisc(x, y, radius, '#ffd23f22', '#ffd23f', 3);
    return;
  }
  drawDisc(x, y, radius, '#6f6248');
  drawDisc(x, y, radius - 12, isUsed ? '#4d4634' : '#3fb6c9', isUsed ? null : '#c9f6ff', 4);
  if (!isUsed) {
    drawDisc(x, y, 20 + ((now / 40) % 46), null, '#c9f6ff', 2);
  }
}

function drawShrineCircle({ x, y, chargeSeconds, isUsed }: Shrine) {
  const fill = isUsed ? '#00000022' : '#b6402f55';
  drawDisc(x, y, SHRINE_RADIUS, fill, isUsed ? '#6b7567' : '#ff6b4a', 4);
  if (chargeSeconds > 0 && !isUsed) {
    const angle = (TAU * chargeSeconds) / SHRINE_CHARGE_SECONDS;
    traceSlice(x, y, SHRINE_RADIUS, -1.57, -1.57 + angle);
    context.fillStyle = '#ff6b4aaa';
    context.fill();
  }
}

/** A channel across the path: dark when it is dry, and glowing more and more before it fills. */
function drawStream(stream: MoltenStream, now: number) {
  const { startX, startY, endX, endY, radius } = stream;
  const { phase, fraction } = streamState(stream);
  const start: Point = [startX, startY];
  const end: Point = [endX, endY];
  strokeLine(start, end, '#1d1516', radius * 2 + 8);
  strokeLine(start, end, '#3a2623', radius * 2 - 6);
  if (phase === 'dry') {
    strokeLine(start, end, '#6b2f1c', 6); // the last of it, still warm
    return;
  }
  if (phase === 'warning') {
    context.globalAlpha = 0.35 + 0.35 * Math.abs(Math.sin(now / 90));
    strokeLine(start, end, '#ff5a1f', (radius * 2 - 6) * (0.25 + 0.75 * fraction));
    context.globalAlpha = 1;
    return;
  }
  context.globalAlpha = Math.min(1, (1 - fraction) * 5);
  strokeLine(start, end, '#e8431a', radius * 2 - 2);
  strokeLine(start, end, '#ff8a2e', radius * 1.4);
  strokeLine(start, end, '#ffd98a', radius * 0.6);
  for (let blob = 0; blob < 6; blob++) {
    const share = (now / 900 + blob / 6) % 1;
    const x = startX + (endX - startX) * share;
    const y = startY + (endY - startY) * share;
    drawDisc(x, y, 7 + (blob % 3) * 3, '#fff1c9cc');
  }
  context.globalAlpha = 1;
}

/** What the train has instead of the places of a map. */
function drawRide(now: number, ride: Ride) {
  drawFurnaceGlow(now);
  drawWagonFire(now, ride);
  drawBendSigns(now, ride);
  drawBeamShadows(ride);
  drawCannonCircle(ride);
  drawLandings(ride);
  drawShellWarnings(ride);
  drawMagnet(ride);
}

function drawPlaces(now: number) {
  const ride = rideOnTrain();
  if (ride) {
    drawRide(now, ride);
    return;
  }
  if (isAtSummit()) {
    drawTurntable();
  }
  const { map } = state;
  map.streams.forEach((stream) => drawStream(stream, now));
  drawArena();
  drawCollapse(now);
  drawHoles();
  drawExit(now);
  for (const station of map.stations ?? []) {
    drawStation(station, now);
  }
  if (map.isCamp) {
    drawDisc(425, -235, 150 + Math.sin(now / 130) * 5, '#ffb04a2e'); // the glow of the camp fire
  }
  map.shrines.forEach(drawShrineCircle);
}

// ---------- powers and attacks ----------

function drawSmoke(now: number) {
  if (!state.powers.smoke) {
    return;
  }
  const { x, y } = state.hero;
  const radius = smokeRadius();
  drawDisc(x, y, radius, '#b5dc6230', '#d8f59a99', 3);
  if (state.evolutions.scythes) {
    // rings closing in from as far as the Reaper's wheel pulls
    const pulse = (now / 700) % 1;
    const pullRadius = reaperPullRadius();
    drawDisc(x, y, pullRadius, null, '#d8f59a44', 2);
    drawDisc(x, y, pullRadius + (radius - pullRadius) * pulse, null, '#d8f59a55', 3);
  }
  for (let puff = 0; puff < 9; puff++) {
    const angle = (now / 1500) * (puff % 2 ? 1 : -0.8) + puff * 0.7;
    const distance = radius * (0.35 + 0.5 * (((puff * 37) % 10) / 10));
    const puffX = x + Math.cos(angle) * distance;
    const puffY = y + Math.sin(angle) * distance;
    drawDisc(puffX, puffY, radius * 0.2, '#cdee8433');
  }
}

/** The player's light is white, so that nobody takes it for a lampkeeper's. */
function drawLantern(now: number) {
  if (!state.powers.lantern) {
    return;
  }
  const { x, y } = state.hero;
  const radius = lanternRadius();
  drawDisc(x, y, radius, '#ffffff1c', '#ffffff99', 2.5);
  for (let index = 0; index < 12; index++) {
    const angle = (index * TAU) / 12 + now / 4000;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    strokeLine(
      [x + cos * (radius - 12), y + sin * (radius - 12)],
      [x + cos * (radius + 5), y + sin * (radius + 5)],
      '#ffffffaa',
      3,
    );
  }
}

function drawWisps(now: number) {
  const radius = wispRadius();
  for (const { x, y } of state.wisps) {
    drawDisc(x, y, radius * (0.95 + 0.05 * Math.sin(now / 180 + x)), '#cff5a044', '#f0ffd0cc', 3);
    drawDisc(x, y, radius * 0.55, '#f0ffd055');
  }
}

function drawFire(now: number) {
  for (const { x, y, radius, secondsLeft, isFriendly } of state.firePatches) {
    const flickering = radius * (0.92 + 0.08 * Math.sin(now / 90 + x));
    context.globalAlpha = clamp(secondsLeft, 0, 1) * 0.75;
    drawDisc(
      x,
      y,
      flickering,
      isFriendly ? '#ffb04a' : '#e2331c',
      isFriendly ? null : '#5a0f0a',
      4,
    );
    drawDisc(x, y, flickering * 0.5, isFriendly ? '#ffe28a' : '#ff8a3d');
  }
  context.globalAlpha = 1;
}

function warningKindOf(kind: MonsterKind): keyof typeof WARNING_STYLES {
  if (kind === 'powderCarrier') {
    return 'powder';
  }
  return kind === 'runner' ? 'runner' : 'slam';
}

function drawLeapWarnings() {
  for (const { leap, kind } of state.enemies) {
    if (leap && leap.type.landingRadius > 0) {
      const airSeconds = leap.phase === 'windUp' ? leap.type.airSeconds : 0;
      const secondsToLanding = airSeconds + Math.max(0, leap.secondsLeft);
      drawWarning(
        leap.x,
        leap.y,
        leap.type.landingRadius,
        1 - secondsToLanding / leap.totalSeconds,
        warningKindOf(kind),
      );
    }
  }
}

/** The light of each lampkeeper: everything in it is hard to hurt. */
function drawLamplight(now: number) {
  for (const lamp of state.enemies.filter(isLitLamp)) {
    const radius = LAMPLIGHT_RADIUS + Math.sin(now / 260 + lamp.x) * 4;
    drawDisc(lamp.x, lamp.y, radius, '#ffd23f26', '#ffd98aaa', 4);
    drawDisc(lamp.x, lamp.y, radius * 0.55, '#ffd23f1c');
  }
}

const TELEGRAPH_COLORS: Record<Telegraph['kind'], string> = {
  frost: '#9be8ff',
  blink: MODIFIERS.blinking.color,
  powder: POWDER_COLOR,
};

function drawTelegraphs() {
  for (const { kind, x, y, radius, secondsLeft, totalSeconds } of state.telegraphs) {
    const color = TELEGRAPH_COLORS[kind];
    drawDisc(x, y, radius, `${color}33`, color, 4);
    drawDisc(x, y, radius * (1 - secondsLeft / totalSeconds), `${color}66`);
  }
}

function drawGroundEffects() {
  for (const effect of state.effects) {
    if (effect.kind === 'ring') {
      const { x, y, radius, color, isFilled } = effect;
      const fraction = effect.secondsLeft / effect.totalSeconds;
      context.globalAlpha = fraction;
      const fill = isFilled ? `${color}88` : null;
      drawDisc(x, y, radius * (1 - fraction * 0.6), fill, color, 9 * fraction + 2);
      context.globalAlpha = 1;
    } else if (effect.kind === 'bell') {
      drawDisc(effect.x, effect.y, effect.radius * 0.9, '#00000033', '#ffd98a88', 3);
    }
  }
}

// ---------- under everyone's feet ----------

function drawEnemyShadow(enemy: Enemy) {
  const { x, y, radius } = enemy;
  if (enemy.isBuried) {
    return;
  }
  if (enemy.isIronclad) {
    drawDisc(x, y, radius + 10, '#ff8a2e44', POWDER_COLOR, 4);
  } else if (enemy.isBoss) {
    drawDisc(x, y, radius + 14, '#c8442e44', '#ff6b4a', 5);
  } else if (enemy.elite === 'blue') {
    drawDisc(x, y, radius + 13, '#1f6fe055', '#5aa9ff', 4);
  } else if (enemy.elite === 'yellow') {
    drawDisc(x, y, radius + 13, '#e0a80055', '#ffd23f', 4);
  } else {
    drawDisc(x + 4, y + 4, radius * 1.05, '#1c2b2855');
  }
}

/** The ring at the player's feet has one arc per dodge: white if ready, and gold on its way. */
function drawDodgeRing() {
  const { hero, totals } = state;
  const { maxDodges } = totals;
  const dodgesReady = Math.min(hero.dodgesReady, maxDodges);
  const gap = maxDodges > 1 ? 0.22 : 0;
  const firstAngle = maxDodges > 1 ? -1.57 : -2.36;
  const span = TAU / maxDodges;
  const length = span - gap * 2;
  const readyColor = hero.slowSeconds > 0 ? '#9be8ff' : '#ffffff';
  drawDisc(hero.x + 3, hero.y + 3, 17, '#1c2b2877');
  if (totals.plated && state.time >= state.plateReadyAt) {
    drawDisc(hero.x, hero.y, 34, null, PLATE_COLOR, 6);
  }

  for (let index = 0; index < maxDodges; index++) {
    const start = firstAngle + index * span + gap;
    const drawArc = (fraction: number, color: string, lineWidth: number) => {
      strokeArc(hero.x, hero.y, 24, start, start + length * fraction, color, lineWidth);
    };
    if (index < dodgesReady) {
      drawArc(1, readyColor, 3.5);
      continue;
    }
    drawArc(1, '#00000055', 4);
    const isRecharging = index === dodgesReady;
    const recharged = 1 - hero.dodgeCooldown / (hero.dodgeCooldownTotal || 1);
    if (isRecharging && recharged > 0) {
      drawArc(recharged, '#ffd98a', 5);
    }
  }
}

function drawDodgeGhosts() {
  for (const effect of state.effects) {
    if (effect.kind === 'ghost') {
      context.globalAlpha = (effect.secondsLeft / effect.totalSeconds) * 0.45;
      drawSprite(getSprite(state.classId), effect.x, effect.y, {
        scale: 1.12,
        isFlipped: effect.isFacingLeft,
      });
    }
  }
  context.globalAlpha = 1;
}

/** Draws the floor and everything on it, in ground coordinates. */
export function drawGround(now: number) {
  drawPath(now);
  drawPlaces(now);
  drawLamplight(now);
  drawLantern(now);
  drawSmoke(now);
  drawWisps(now);
  drawFire(now);
  drawLeapWarnings();
  drawYellowWarnings();
  drawBossGround();
  drawTelegraphs();
  drawGroundEffects();
  state.enemies.forEach(drawEnemyShadow);
  drawDodgeRing();
  useScreenTransform();
  drawDodgeGhosts();
  for (const orb of state.orbs) {
    drawDisc(orb.x + 3, orb.y + 3, 10, '#00000055');
  }
}
