/** The boss's own warnings on the ground, and his shockwaves. */
import type { BossEnemy, BossFight, Point } from '../types/index.ts';
import { context } from '../core/dom.ts';
import { clamp, TAU } from '../core/utils.ts';
import { BELLRINGER } from '../data/boss.ts';
import { bossFights, state } from '../game/state.ts';
import { drawWarning } from './ground.ts';
import { fillPolygon, strokeArc, traceSlice } from './shapes.ts';

/** The slice where the coming shockwave has its gap. */
function drawSafeGap(boss: BossEnemy) {
  const { leap } = boss;
  if (!leap || leap.gapAngle === undefined) {
    return;
  }
  traceSlice(
    leap.x,
    leap.y,
    330,
    leap.gapAngle - BELLRINGER.shockwaveGap,
    leap.gapAngle + BELLRINGER.shockwaveGap,
  );
  context.closePath();
  context.fillStyle = '#7be0a333';
  context.fill();
  context.strokeStyle = '#7be0a3aa';
  context.lineWidth = 3;
  context.stroke();
}

/** How far it is from a point, in a direction, to the edge of the arena. */
function distanceToArenaEdge(x: number, y: number, directionX: number, directionY: number) {
  const { arena } = state.map;
  if (!arena) {
    return 0;
  }
  const dx = x - arena.x;
  const dy = y - arena.y;
  const along = dx * directionX + dy * directionY;
  const radius = arena.radius - 10;
  return -along + Math.sqrt(Math.max(0, along * along - (dx * dx + dy * dy - radius ** 2)));
}

/** The lane he is about to charge through. It fills up until he goes. */
function drawChargeLane(boss: BossEnemy, angle: number, fraction: number) {
  const directionX = Math.cos(angle);
  const directionY = Math.sin(angle);
  const length = distanceToArenaEdge(boss.x, boss.y, directionX, directionY);
  const halfWidth = boss.radius + 6;
  const lane = (share: number): Point[] => {
    const endX = directionX * length * share;
    const endY = directionY * length * share;
    const sideX = -directionY * halfWidth;
    const sideY = directionX * halfWidth;
    return [
      [boss.x + sideX, boss.y + sideY],
      [boss.x + sideX + endX, boss.y + sideY + endY],
      [boss.x - sideX + endX, boss.y - sideY + endY],
      [boss.x - sideX, boss.y - sideY],
    ];
  };
  fillPolygon(lane(1), '#5a0f0a66');
  context.strokeStyle = '#fff3e0';
  context.lineWidth = 4;
  context.stroke();
  fillPolygon(lane(fraction), '#ff3b2a88');
}

/** Draws everything the bosses paint on the ground. */
export function drawBossGround() {
  bossFights().forEach(drawGroundOf);
}

function drawGroundOf(fight: BossFight) {
  const { boss, chargeAngle } = fight;
  if (boss) {
    drawSafeGap(boss);
  }
  if (boss && chargeAngle !== null) {
    const isCharging = fight.state === 'charge';
    const fraction = isCharging ? 1 : clamp(1 - fight.stateSeconds / 0.95, 0, 1);
    drawChargeLane(boss, chargeAngle, fraction);
  }
  for (const { x, y, radius, secondsLeft, totalSeconds, kind } of fight.hazards) {
    if (secondsLeft <= totalSeconds) {
      drawWarning(x, y, radius, 1 - secondsLeft / totalSeconds, kind ?? 'slam');
    }
  }
  context.lineCap = 'butt'; // so the edges of the gap are straight
  for (const { x, y, radius, delaySeconds, gapAngle, gapHalfWidth } of fight.shockwaves) {
    if (delaySeconds > 0) {
      continue;
    }
    const start = gapAngle + gapHalfWidth;
    const end = gapAngle - gapHalfWidth + TAU;
    strokeArc(x, y, radius, start, end, '#4a0d08aa', 34);
    strokeArc(x, y, radius, start, end, '#ff4a2e', 20);
    strokeArc(x, y, radius, start, end, '#ffe0b0', 7);
  }
  context.lineCap = 'round';
}
