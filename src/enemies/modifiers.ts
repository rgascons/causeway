/** What elite modifiers do, and how yellow elites call for help. Leeching is in enemies.ts. */
import type { EliteEnemy } from '../types/index.ts';
import { sounds } from '../core/sound.ts';
import { random, randomBetween, TAU } from '../core/utils.ts';
import { emitParticles, emitRing } from '../game/effects.ts';
import { state } from '../game/state.ts';
import { cellAt, isCellOpen } from '../world/grid.ts';
import { spawnNear } from './spawn.ts';

const FREEZE_SECONDS = 1.05;
const BLINK_SECONDS = 0.9;

/** Does what an elite's modifiers do. `distance` is how far away the player is. */
export function updateModifiers(elite: EliteEnemy, distance: number, deltaSeconds: number) {
  callReinforcements(elite);
  if (elite.modifiers.includes('burning')) {
    elite.fireTrailCooldown -= deltaSeconds;
    leaveFire(elite, distance);
  }
  if (elite.modifiers.includes('freezing')) {
    elite.freezeCooldown -= deltaSeconds;
    startFreezingBurst(elite, distance);
  }
  if (elite.modifiers.includes('blinking')) {
    elite.blinkCooldown -= deltaSeconds;
    startBlink(elite, distance);
  }
}

/** Yellow elites call more monsters at two thirds and at one third of their health. */
function callReinforcements(elite: EliteEnemy) {
  const callsLeft = elite.reinforcementCalls ?? 0;
  if (callsLeft === 0 || elite.health >= (elite.maxHealth * callsLeft) / 3) {
    return;
  }
  elite.reinforcementCalls = callsLeft - 1;
  emitRing(elite.x, elite.y, 130, 0.45, '#ffd23f');
  sounds.yellow();
  for (let index = 0; index < 7; index++) {
    const helper = spawnNear(random() < 0.4 ? 'runner' : 'grunt', elite.x, elite.y, 110);
    emitParticles(helper.x, helper.y, '#ffd23f', 3);
  }
}

function leaveFire(elite: EliteEnemy, distance: number) {
  if (elite.fireTrailCooldown > 0) {
    return;
  }
  elite.fireTrailCooldown = 0.5;
  state.firePatches.push({
    x: elite.x,
    y: elite.y,
    radius: 32 * Math.min(elite.scale, 1.4),
    secondsLeft: 3.6,
    isFriendly: false,
  });
  if (distance < 500) {
    sounds.burning();
  }
}

function startFreezingBurst(elite: EliteEnemy, distance: number) {
  if (elite.freezeCooldown > 0 || distance >= 330) {
    return;
  }
  elite.freezeCooldown = randomBetween(4.5, 6.5);
  state.telegraphs.push({
    kind: 'frost',
    enemy: elite,
    x: elite.x,
    y: elite.y,
    radius: elite.elite === 'blue' ? 115 : 165,
    secondsLeft: FREEZE_SECONDS,
    totalSeconds: FREEZE_SECONDS,
  });
  sounds.freezing();
}

/** Marks a spot right beside the player, where the elite is about to appear. */
function startBlink(elite: EliteEnemy, distance: number) {
  if (elite.blinkCooldown > 0 || distance <= 170) {
    return;
  }
  elite.blinkCooldown = randomBetween(4, 6);
  const angle = random() * TAU;
  const x = state.hero.x + Math.cos(angle) * 55;
  const y = state.hero.y + Math.sin(angle) * 55;
  if (!isCellOpen(cellAt(x, y))) {
    return;
  }
  state.telegraphs.push({
    kind: 'blink',
    enemy: elite,
    x,
    y,
    radius: 70,
    secondsLeft: BLINK_SECONDS,
    totalSeconds: BLINK_SECONDS,
  });
  sounds.blinking();
}
