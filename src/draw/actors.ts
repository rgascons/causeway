/** Everything that stands up, drawn from back to front. */
import type {
  BossFight,
  Cord,
  Decoration,
  Drop,
  EliteEnemy,
  Enemy,
  Gate,
  Obstacle,
  Pickaxe,
  Point,
  Shield,
  Shrine,
} from '../types/index.ts';
import { context } from '../core/dom.ts';
import { clamp, ISO_SCALE_X, ISO_SCALE_Y, TAU } from '../core/utils.ts';
import { TILESETS } from '../data/tiles.ts';
import { JUMP_SECONDS } from '../enemies/cord.ts';
import { isHanging } from '../enemies/hauler.ts';
import { isLitLamp } from '../enemies/lamplight.ts';
import { bossFights, bossOf, state } from '../game/state.ts';
import { drawPrism } from './blocks.ts';
import { drawAt, fillCircle, fillPolygon, strokeLine } from './shapes.ts';
import { BOSS_COLORS, drawSprite, getSprite, MONSTER_COLORS } from './sprites.ts';
import { isOnScreen, toScreen, zoom } from './view.ts';
import { DARK_TWIN_COLOR } from './yellows.ts';

const HERO_SCALE = 1.12;
/** Seconds of flight that the streak behind a drop shows. */
const TAIL_SECONDS = 0.05;
const FROST_COLOR = '#9be8ff';
/** A gate is drawn as a row of this many posts on each side of its middle post. */
const POSTS_PER_SIDE = 5;
/** How much lower the Foreman stands while he is stuck in a hole. */
const DEPTH_IN_HOLE = 62;
/** And how much lower a Hauler is who hangs over the edge of the train. */
const HANGING_DEPTH = 34;
/** How high the Twins are while they run around with their cord. */
const SPIN_HEIGHT = 16;
const CORD_JUMP_HEIGHT = 80;

/** How to draw something, and how far back it stands. */
interface Drawable {
  depth: number;
  draw: () => void;
}

// ---------- monsters ----------

function eliteColor({ elite, isDarkTwin }: EliteEnemy) {
  if (elite === 'blue') {
    return '#2f7fe6';
  }
  return isDarkTwin ? DARK_TWIN_COLOR : '#efb810';
}

function monsterColor(enemy: Enemy) {
  if (enemy.elite) {
    return eliteColor(enemy);
  }
  if (enemy.isBoss) {
    return BOSS_COLORS[bossOf(enemy.fight).sprite];
  }
  return enemy.isDrowned ? '#5c9a92' : MONSTER_COLORS[enemy.kind];
}

/** The Twins jump to both ends of their cord, and hover a little while they run around with it. */
function heightWithCord({ phase, secondsLeft }: Cord) {
  if (phase === 'pull' && secondsLeft < JUMP_SECONDS) {
    return Math.sin((Math.PI * Math.max(0, secondsLeft)) / JUMP_SECONDS) * CORD_JUMP_HEIGHT;
  }
  return phase === 'spin' ? SPIN_HEIGHT : 0;
}

/** Its height above the ground: along its jump, or bobbing as it walks. */
function monsterHeight(enemy: Enemy) {
  const { leap } = enemy;
  if (enemy.isBoss && enemy.fight.trap) {
    return -DEPTH_IN_HOLE;
  }
  if (isHanging(enemy)) {
    return -HANGING_DEPTH;
  }
  if (enemy.elite && enemy.cord && enemy.cord.phase !== 'slack') {
    return heightWithCord(enemy.cord);
  }
  if (leap) {
    const { airSeconds, height } = leap.type;
    const isInAir = leap.phase === 'air';
    return isInAir ? Math.sin(Math.PI * clamp(leap.secondsLeft / airSeconds, 0, 1)) * height : 0;
  }
  return enemy.stunSeconds > 0 ? 0 : Math.abs(Math.sin(enemy.walkCycle)) * 5;
}

/** Monsters duck before a leap, stretch during it, and slump when they are stunned. */
function monsterStretch(enemy: Enemy) {
  if (enemy.leap) {
    return enemy.leap.phase === 'windUp' ? 0.68 : 1.12;
  }
  if (enemy.elite && enemy.cord?.phase === 'pull') {
    return enemy.cord.secondsLeft > JUMP_SECONDS ? 0.68 : 1.12;
  }
  return enemy.stunSeconds > 0 ? 0.82 : 1;
}

/** A digger under the ground: a mound that trembles just before the burst. */
function drawMound(enemy: Enemy, now: number) {
  const tremble = enemy.leap ? Math.sin(now / 18) * 3 : 0;
  drawSprite(getSprite('mound'), enemy.x + tremble, enemy.y - tremble, { scale: enemy.scale });
}

/** A steel plate that stands on the side its bearer holds it. It cracks as it wears down. */
function drawShield(enemy: Enemy, { angle, strength }: Shield) {
  const reach = enemy.radius + 7;
  const halfWidth = 23 * enemy.scale;
  const centerX = enemy.x + Math.cos(angle) * reach;
  const centerY = enemy.y + Math.sin(angle) * reach;
  const sideX = -Math.sin(angle) * halfWidth;
  const sideY = Math.cos(angle) * halfWidth;
  const cornerAt = (side: number, height: number) =>
    toScreen(centerX + sideX * side, centerY + sideY * side, height * enemy.scale);
  const outline = [cornerAt(-1.1, 2), cornerAt(1.1, 2), cornerAt(1.1, 43), cornerAt(-1.1, 43)];
  fillPolygon(outline, '#2b2f36');
  const plate = [cornerAt(-1, 5), cornerAt(1, 5), cornerAt(1, 40), cornerAt(-1, 40)];
  fillPolygon(plate, enemy.flashSeconds > 0 ? '#fff' : '#b4bcc6');
  fillPolygon([cornerAt(-1, 20), cornerAt(1, 20), cornerAt(1, 25), cornerAt(-1, 25)], '#7a828d');
  if (strength < 0.65) {
    strokeLine(cornerAt(-0.5, 40), cornerAt(0.1, 18), '#2b2f36', 2.5 * zoom);
  }
  if (strength < 0.35) {
    strokeLine(cornerAt(0.8, 34), cornerAt(-0.3, 5), '#2b2f36', 2.5 * zoom);
  }
}

/** Draws something so that the near edge of a hole hides what is below it. */
function drawInHole({ x, y, radius }: Obstacle, draw: () => void) {
  const [screenX, screenY] = toScreen(x, y);
  const width = radius * Math.SQRT2 * ISO_SCALE_X * zoom;
  const height = radius * Math.SQRT2 * ISO_SCALE_Y * zoom;
  context.save();
  context.beginPath();
  context.ellipse(screenX, screenY, width, height, 0, 0, Math.PI);
  context.lineTo(screenX - width * 3, screenY);
  context.lineTo(screenX - width * 3, screenY - 600 * zoom);
  context.lineTo(screenX + width * 3, screenY - 600 * zoom);
  context.lineTo(screenX + width * 3, screenY);
  context.closePath();
  context.clip();
  draw();
  context.restore();
}

function drawMonster(enemy: Enemy, now: number) {
  if (enemy.isBuried) {
    drawMound(enemy, now);
    return;
  }
  const { shield } = enemy;
  // things with a larger x + y are closer to the viewer
  const isShieldInFront = shield && Math.cos(shield.angle) + Math.sin(shield.angle) > 0;
  if (shield && !isShieldInFront) {
    drawShield(enemy, shield);
  }
  const trap = enemy.isBoss ? enemy.fight.trap : null;
  if (trap) {
    drawInHole(trap, () => drawMonsterBody(enemy, now));
  } else {
    drawMonsterBody(enemy, now);
  }
  if (shield && isShieldInFront) {
    drawShield(enemy, shield);
  }
}

function spriteKindOf(enemy: Enemy) {
  if (enemy.isBoss) {
    return bossOf(enemy.fight).sprite;
  }
  return enemy.isIronclad ? 'ironclad' : enemy.kind;
}

function drawMonsterBody(enemy: Enemy, now: number) {
  const { hero } = state;
  const sprite = getSprite(spriteKindOf(enemy), {
    color: monsterColor(enemy),
    isWhite: enemy.flashSeconds > 0,
    hasCrown: enemy.elite !== undefined,
  });
  // they face the player, who is to the right on screen when x - y is larger
  const isFlipped = hero.x - hero.y < enemy.x - enemy.y;
  drawSprite(sprite, enemy.x, enemy.y, {
    height: monsterHeight(enemy),
    scale: enemy.scale,
    isFlipped,
    stretch: monsterStretch(enemy),
  });
  if (enemy.isBoss && isLitLamp(enemy)) {
    drawBossLamp(enemy, now);
  }
  if (enemy.frozenUntil > state.time) {
    context.globalAlpha = 0.6;
    const ice = getSprite('crystal', { color: FROST_COLOR });
    drawSprite(ice, enemy.x, enemy.y, { scale: 0.8 * enemy.scale });
    context.globalAlpha = 1;
  }
  if (enemy.stunSeconds > 0.05 && !enemy.leap) {
    drawStunStars(enemy, now);
  }
  if (enemy.slowSeconds > 0 || enemy.burnSeconds > 0) {
    drawTint(enemy, enemy.burnSeconds > 0 ? '#ff7a3d' : FROST_COLOR);
  }
}

/** The glow of the lamp on the Foreman's back. Without it, the lamp is dark. */
function drawBossLamp(boss: Enemy, now: number) {
  const [x, y] = toScreen(boss.x, boss.y, monsterHeight(boss) + 110 * boss.scale);
  const flicker = 1 + Math.sin(now / 90) * 0.06;
  fillCircle(x, y, 34 * zoom * flicker, '#ffd23f44');
  fillCircle(x, y, 20 * zoom * flicker, '#ffe28a99');
  fillCircle(x, y, 10 * zoom, '#fff6d8');
}

function drawStunStars(enemy: Enemy, now: number) {
  let height = enemy.kind === 'brute' ? 58 : 34;
  if (enemy.isBoss) {
    height = 175;
  }
  const [x, y] = toScreen(enemy.x, enemy.y, height);
  context.fillStyle = '#ffe28a';
  for (let index = 0; index < 3; index++) {
    const angle = now / 160 + index * 2.1;
    context.fillRect(x + Math.cos(angle) * 11 * zoom - 2, y + Math.sin(angle) * 4 * zoom - 2, 4, 4);
  }
}

/** A glow on a monster that is slowed or burning. */
function drawTint(enemy: Enemy, color: string) {
  const [x, y] = toScreen(enemy.x, enemy.y, 14 * enemy.scale);
  context.globalAlpha = 0.45;
  context.beginPath();
  context.arc(x, y, 11 * enemy.scale * zoom, 0, TAU);
  context.fillStyle = color;
  context.fill();
  context.globalAlpha = 1;
}

// ---------- the player ----------

function drawHero(now: number) {
  const { hero } = state;
  const isBlinkedOff = Math.floor(now / 60) % 2 === 1;
  if (hero.invulnerableSeconds > 0 && isBlinkedOff) {
    return;
  }
  drawSprite(getSprite(state.classId), hero.x, hero.y, {
    height: Math.abs(Math.sin(hero.walkCycle)) * 6,
    scale: HERO_SCALE,
    isFlipped: hero.facing < 0,
  });
}

/** Shows the player through a boss who stands in front of them. */
function drawHeroBehindBoss({ boss, isWon }: BossFight) {
  const { hero } = state;
  if (!boss || isWon) {
    return;
  }
  const [heroX, heroY] = toScreen(hero.x, hero.y);
  const [bossX, bossY] = toScreen(boss.x, boss.y);
  const gap = bossY - heroY;
  if (gap > 0 && gap < 230 * zoom && Math.abs(heroX - bossX) < 95 * zoom) {
    context.globalAlpha = 0.5;
    drawSprite(getSprite(state.classId), hero.x, hero.y, {
      scale: HERO_SCALE,
      isFlipped: hero.facing < 0,
    });
    context.globalAlpha = 1;
  }
}

function drawScythe([x, y, angle]: [x: number, y: number, angle: number]) {
  const [screenX, screenY] = toScreen(x, y, 16);
  const isEvolved = state.evolutions.scythes;
  const scale = isEvolved ? 1.7 : 1;
  context.save();
  context.translate(screenX, screenY);
  context.scale(zoom * scale, zoom * 0.75 * scale);
  context.rotate(angle + 0.8 + state.scytheAngle * 3);
  context.beginPath();
  context.arc(0, 0, 19, -1.5, 1.5);
  context.arc(-9, 0, 17, 1.15, -1.15, true);
  context.closePath();
  context.fillStyle = isEvolved ? '#e4f7b0' : '#fff';
  context.fill();
  context.strokeStyle = isEvolved ? '#4f7a1c' : '#4d6660';
  context.lineWidth = 1.5;
  context.stroke();
  context.restore();
}

function drawPickaxe({ x, y, phase }: Pickaxe, now: number) {
  if (phase === 'stuck') {
    const [glowX, glowY] = toScreen(x, y, 36);
    fillCircle(glowX, glowY, (15 + Math.sin(now / 60 + x) * 4) * zoom, '#b98cff66');
    drawSprite(getSprite('rod'), x, y);
    return;
  }
  const position = toScreen(x, y, 18);
  drawAt(position, zoom, () => {
    context.rotate(now / 55 + x);
    strokeLine([0, 14], [0, -12], '#a8683a', 4.5);
    context.strokeStyle = '#4d5a66';
    context.lineWidth = 8;
    traceBlade();
    context.stroke();
    context.strokeStyle = '#e4ecf5';
    context.lineWidth = 4.5;
    traceBlade();
    context.stroke();
  });
}

/** The curved head of a pickaxe. */
function traceBlade() {
  context.beginPath();
  context.moveTo(-15, -4);
  context.quadraticCurveTo(0, -20, 15, -4);
}

// ---------- the map ----------

function drawObstacle(obstacle: Obstacle) {
  if (obstacle.kind === 'hole') {
    return; // these are drawn with the ground
  }
  drawSprite(getSprite(obstacle.kind), obstacle.x, obstacle.y);
}

function drawScenery({ kind, x, y, scale }: Decoration) {
  if (kind === 'pad') {
    return; // these lie flat, and are drawn with the ground
  }
  const color = kind === 'arch' ? TILESETS[state.route.tile].archColor : undefined;
  drawSprite(getSprite(kind, { color }), x, y, { scale: scale * 1.15 });
}

function gateColor(gate: Gate) {
  if (gate.isBossGate) {
    return '#2f7f78';
  }
  return gate.guards?.kind === 'blue' ? '#4f86b8' : '#c79a2c';
}

function drawGatePost(gate: Gate, x: number, y: number) {
  const position = toScreen(x, y);
  if (isOnScreen(position, { side: 40, top: 40, bottom: 90 })) {
    drawAt(position, zoom, () => {
      drawPrism(context, 0, 0, 11, 8 + 50 * gate.raisedAmount, gateColor(gate), 0.75);
    });
  }
}

function drawShrine(shrine: Shrine) {
  const position = toScreen(shrine.x, shrine.y);
  if (isOnScreen(position, { side: 60, top: 60, bottom: 90 })) {
    drawAt(position, zoom, () => {
      drawPrism(context, 0, 0, 17, 16, '#6b7567');
      drawPrism(context, 0, -16, 9, 30, shrine.isUsed ? '#59635a' : '#ff6b4a', 0.3);
    });
  }
}

// ---------- drops ----------

function drawDrop(drop: Drop, now: number) {
  const bounce = Math.abs(Math.sin(now / 260 + drop.x)) * 5;
  const height = 4 + bounce + (drop.height ?? 0);
  const position = toScreen(drop.x, drop.y, height);
  if (isOnScreen(position, { side: 20, top: 20, bottom: 20 })) {
    if (drop.height) {
      drawTail(drop, position, height);
    }
    drawAt(position, zoom, () => paintDrop(drop));
  }
}

const TAIL_COLORS: Record<Drop['kind'], string> = {
  xp: '#7be0a3',
  gold: '#ffd23f',
  heal: '#ff8a7a',
  item: '#fff3c4',
};

/** A streak behind a drop that flies to the player after a wave. */
function drawTail({ x, y, velocityX, velocityY, kind }: Drop, position: Point, height: number) {
  const tail = toScreen(x - velocityX * TAIL_SECONDS, y - velocityY * TAIL_SECONDS, height);
  strokeLine(tail, position, `${TAIL_COLORS[kind]}88`, 5 * zoom);
}

function paintDrop(drop: Drop) {
  switch (drop.kind) {
    case 'xp':
      paintGem(drop.amount > 4 ? 8 : 5);
      break;
    case 'gold':
      paintCoin();
      break;
    case 'heal':
      paintHeart();
      break;
    case 'item':
      paintItemBeam(drop.item.isRare ? '#ffd23f' : '#5aa9ff');
      break;
  }
}

function paintGem(size: number) {
  const diamond = (width: number, height: number): Point[] => [
    [0, -height],
    [width, 0],
    [0, height],
    [-width, 0],
  ];
  fillPolygon(diamond(size + 1.5, size + 2), '#0f5a38');
  fillPolygon(diamond(size, size), '#7be0a3');
}

function paintCoin() {
  context.fillStyle = '#7a5200';
  context.beginPath();
  context.ellipse(0, 2, 7, 6, 0, 0, TAU);
  context.fill();
  context.fillStyle = '#ffd23f';
  context.beginPath();
  context.ellipse(0, 0, 7, 5.5, 0, 0, TAU);
  context.fill();
}

/** Healing is a red cross on white. */
function paintHeart() {
  context.fillStyle = '#fff';
  context.fillRect(-9, -9, 18, 18);
  context.fillStyle = '#e2331c';
  context.fillRect(-2.5, -7, 5, 14);
  context.fillRect(-7, -2.5, 14, 5);
}

/** Items stand in a beam of light, so they are easy to find in a crowd. */
function paintItemBeam(color: string) {
  context.globalAlpha = 0.35;
  context.fillStyle = color;
  context.fillRect(-5, -130, 10, 130);
  context.globalAlpha = 1;
  drawPrism(context, 0, 4, 12, 13, color);
}

// ---------- all together ----------

/** On this kind of map, things with a larger x + y are closer to the viewer. */
function collectDrawables(now: number): Drawable[] {
  const { map, hero } = state;
  const drawables: Drawable[] = [];
  const add = (x: number, y: number, draw: () => void) => {
    drawables.push({ depth: x + y, draw });
  };
  for (const enemy of state.enemies) {
    add(enemy.x, enemy.y, () => drawMonster(enemy, now));
  }
  for (const obstacle of map.obstacles) {
    add(obstacle.x, obstacle.y, () => drawObstacle(obstacle));
  }
  for (const decoration of map.decorations) {
    add(decoration.x, decoration.y, () => drawScenery(decoration));
  }
  for (const gate of map.gates) {
    for (let post = -POSTS_PER_SIDE; post <= POSTS_PER_SIDE; post++) {
      const offset = (post * gate.halfWidth) / 5.54;
      const x = gate.x + gate.normalX * offset;
      const y = gate.y + gate.normalY * offset;
      add(x, y, () => drawGatePost(gate, x, y));
    }
  }
  for (const shrine of map.shrines) {
    add(shrine.x, shrine.y, () => drawShrine(shrine));
  }
  for (const drop of state.drops) {
    add(drop.x, drop.y, () => drawDrop(drop, now));
  }
  add(hero.x, hero.y, () => drawHero(now));
  for (const keg of state.kegs) {
    add(keg.x, keg.y, () => drawSprite(getSprite('keg'), keg.x, keg.y));
  }
  for (const pickaxe of state.pickaxes) {
    add(pickaxe.x, pickaxe.y, () => drawPickaxe(pickaxe, now));
  }
  for (const scythe of state.scythes) {
    add(scythe[0], scythe[1], () => drawScythe(scythe));
  }
  return drawables;
}

/** Draws everything that stands up, the farthest things first. */
export function drawActors(now: number) {
  const drawables = collectDrawables(now);
  drawables.sort((first, second) => first.depth - second.depth);
  for (const { draw } of drawables) {
    draw();
  }
  bossFights().forEach(drawHeroBehindBoss);
}
