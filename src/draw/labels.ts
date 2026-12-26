/** Words and signs over the picture: elite names, numbers, hints, and the arrow to the next goal. */
import type { EliteEnemy, HordeKind, Point, Station } from '../types/index.ts';
import { context } from '../core/dom.ts';
import { clamp, hypot } from '../core/utils.ts';
import { campStageOf, stageName } from '../data/acts.ts';
import { FURIOUS, HOOKING, LEAPING, MODIFIERS } from '../data/modifiers.ts';
import { isBossFightActive } from '../enemies/boss.ts';
import { currentAct, state } from '../game/state.ts';
import { CANNON_OFFSET, isDocked } from '../world/rival-train.ts';
import { drawOutlinedText } from './shapes.ts';
import { isOnScreen, toScreen, viewHeight, viewWidth, zoom } from './view.ts';

const FONT = '"Alegreya Sans",sans-serif';
/** How high above its feet an elite's health bar floats. */
const BAR_HEIGHTS: Record<HordeKind, number> = {
  grunt: 46,
  runner: 32,
  brute: 62,
  acolyte: 62,
  digger: 42,
  shieldbearer: 58,
  lampkeeper: 66,
  powderCarrier: 48,
  hauler: 70,
  twin: 60,
};
const TAG_SPACING = 8;
/** The player only sees the hint of a shrine or gate that is this near. */
const HINT_DISTANCE = 230;

function drawLabel(text: string, [x, y]: Point) {
  context.font = `700 16px ${FONT}`;
  drawOutlinedText(text, x, y, '#f3ead8', 4);
}

// ---------- elites ----------

function drawEliteTags() {
  const tagged: { elite: EliteEnemy; position: Point }[] = [];
  context.textAlign = 'center';
  for (const enemy of state.enemies) {
    if (!enemy.elite) {
      continue;
    }
    const position = toScreen(enemy.x, enemy.y, BAR_HEIGHTS[enemy.kind] * enemy.scale);
    if (!isOnScreen(position, { side: 80, top: 20, bottom: 60 })) {
      continue;
    }
    drawHealthBar(enemy, position);
    if (carriesTag(enemy)) {
      tagged.push({ elite: enemy, position });
    }
  }
  // names go over all of the bars
  for (const { elite, position } of tagged) {
    drawModifierNames(elite, position);
  }
}

/** Every yellow elite shows its modifiers. In a blue pack only one does, until it dies. */
function carriesTag(elite: EliteEnemy) {
  const { pack } = elite;
  if (elite.elite === 'yellow' || !pack.leader || pack.leader.isDead) {
    pack.leader = elite;
  }
  return pack.leader === elite;
}

/** Each twin shows the health of both, side by side, with its own a little higher. */
function drawTwinBars(elite: EliteEnemy, [x, y]: Point) {
  const width = 44 * Math.max(zoom, 0.8);
  const pair = elite.isDarkTwin ? [elite.twin!, elite] : [elite, elite.twin!];
  pair.forEach((twin, index) => {
    const left = x + (index === 0 ? -width - 2 : 2);
    const height = twin === elite ? 6 : 4;
    const share = twin.isDead ? 0 : clamp(twin.health / twin.maxHealth, 0, 1);
    context.fillStyle = '#0a1d1d';
    context.fillRect(left - 1, y - 1, width + 2, height + 2);
    context.fillStyle = twin.isDarkTwin ? '#b58fd0' : '#ffd23f';
    context.fillRect(left, y, width * share, height);
  });
}

function drawHealthBar(elite: EliteEnemy, [x, y]: Point) {
  if (elite.twin) {
    drawTwinBars(elite, [x, y]);
    return;
  }
  const isBlue = elite.elite === 'blue';
  const width = (isBlue ? 34 : 74) * Math.max(zoom, 0.8);
  context.fillStyle = '#0a1d1d';
  context.fillRect(x - width / 2 - 1, y - 1, width + 2, 7);
  context.fillStyle = isBlue ? '#5aa9ff' : '#ffd23f';
  context.fillRect(x - width / 2, y, width * clamp(elite.health / elite.maxHealth, 0, 1), 5);
}

/** How a yellow elite attacks. Those with Blinking already say so. */
function yellowTags({ kind, modifiers, isFurious }: EliteEnemy) {
  if (kind === 'hauler') {
    return [HOOKING];
  }
  if (isFurious) {
    return [FURIOUS];
  }
  return modifiers.includes('blinking') ? [] : [LEAPING];
}

function drawModifierNames(elite: EliteEnemy, [centerX, y]: Point) {
  const tags = elite.modifiers.map((id) => MODIFIERS[id]);
  if (elite.elite === 'yellow') {
    tags.unshift(...yellowTags(elite));
  }
  context.font = `800 14px ${FONT}`;
  const widthOf = (text: string) => context.measureText(text).width + TAG_SPACING;
  const totalWidth = tags.reduce((total, tag) => total + widthOf(tag.name), -TAG_SPACING);
  let x = centerX - totalWidth / 2;
  context.textAlign = 'left';
  for (const tag of tags) {
    drawOutlinedText(tag.name, x, y - (elite.elite === 'blue' ? 20 : 6), tag.color, 3.5);
    x += widthOf(tag.name);
  }
  context.textAlign = 'center';
}

// ---------- numbers ----------

function drawFloatingTexts() {
  for (const floatingText of state.floatingTexts) {
    const { x, y, height, text, secondsLeft, isCritical, isHealing, isWeak } = floatingText;
    const [screenX, screenY] = toScreen(x, y, height + (0.6 - secondsLeft) * 50);
    const plainColor = isWeak ? '#b5a184' : '#fff';
    const damageColor = isCritical ? '#ffd23f' : plainColor;
    context.globalAlpha = clamp(secondsLeft * 3, 0, 1);
    context.font = `800 ${isCritical ? 20 : 14}px ${FONT}`;
    drawOutlinedText(String(text), screenX, screenY, isHealing ? '#7be0a3' : damageColor, 3);
  }
  context.globalAlpha = 1;
}

// ---------- hints ----------

function stationLabel(station: Station) {
  if (station.kind === 'shop') {
    return 'Store';
  }
  return station.isUsed ? 'Dry' : 'Healing pool, one use';
}

function drawHints() {
  const { map, hero } = state;
  for (const station of map.stations ?? []) {
    if (!station.isHeroInside) {
      const height = station.kind === 'shop' ? 118 : 34;
      drawLabel(stationLabel(station), toScreen(station.x, station.y, height));
    }
  }
  if (map.isCamp) {
    const act = currentAct();
    const nextStage = stageName(act, campStageOf(act) + 1).toLowerCase();
    drawLabel(`To ${nextStage}`, toScreen(...map.exit, 50));
  }
  const shrine = map.shrines.find(
    ({ x, y, isUsed }) => !isUsed && hypot(x - hero.x, y - hero.y) < HINT_DISTANCE,
  );
  if (shrine) {
    drawLabel('Stand here to call an elite', toScreen(shrine.x, shrine.y, 70));
  }
  const { ride } = state;
  if (ride?.rival?.hasCannon && isDocked(ride.rival)) {
    drawLabel('Stand here to blow it up', toScreen(CANNON_OFFSET.x, CANNON_OFFSET.y, 78));
  }
  const gate = map.gates.find(
    ({ x, y, isOpen }) => !isOpen && hypot(x - hero.x, y - hero.y) < HINT_DISTANCE,
  );
  if (gate) {
    drawLabel('Kill the elites to open', toScreen(gate.x, gate.y, 100));
  }
}

// ---------- the arrow ----------

/** Where to go next: the next corner of the path, or the gate or exit if that comes first. */
function nextGoal(): Point {
  const { map, progress } = state;
  const gate = map.gates.find(({ isOpen }) => !isOpen);
  const heroDistance = progress * map.length;
  const goalDistance = gate ? gate.distanceAlongPath : Infinity;
  const nextCorner = map.cornerDistances.findIndex((distance) => distance > heroDistance + 150);
  if (nextCorner > 0 && map.cornerDistances[nextCorner] < goalDistance) {
    return map.corners[nextCorner];
  }
  return gate ? [gate.x, gate.y] : map.exit;
}

/** On the train there is only one place to go: the cannon of the second one. */
function currentGoal(): Point | null {
  const { ride, map, isOver } = state;
  if (isOver || map.isCamp || isBossFightActive()) {
    return null;
  }
  if (ride) {
    const hasGoal = ride.rival?.hasCannon && isDocked(ride.rival);
    return hasGoal ? [CANNON_OFFSET.x, CANNON_OFFSET.y] : null;
  }
  return nextGoal();
}

function drawArrow() {
  const goal = currentGoal();
  if (!goal) {
    return;
  }
  const [goalX, goalY] = toScreen(...goal);
  const dx = goalX - viewWidth / 2;
  const dy = goalY - viewHeight / 2;
  const distance = hypot(dx, dy);
  if (distance <= 150) {
    return;
  }
  const ringRadius = Math.min(viewWidth, viewHeight) * 0.33;
  context.save();
  context.translate(
    viewWidth / 2 + (dx / distance) * ringRadius,
    viewHeight / 2 + (dy / distance) * ringRadius * 0.9,
  );
  context.rotate(Math.atan2(dy, dx));
  context.globalAlpha = 0.85;
  context.fillStyle = '#f3ead8';
  context.strokeStyle = '#0a1d1d';
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(15, 0);
  context.lineTo(-8, -10);
  context.lineTo(-3, 0);
  context.lineTo(-8, 10);
  context.closePath();
  context.stroke();
  context.fill();
  context.restore();
}

/** Draws all text and signs, over everything else. */
export function drawLabels() {
  drawEliteTags();
  drawFloatingTexts();
  drawHints();
  drawArrow();
}
