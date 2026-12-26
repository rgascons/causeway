/**
 * The Twins, two smaller yellow elites who hunt together. They come from opposite sides, with a
 * burning cord between them, and take turns to leap. When one falls, the other gets some health back, takes over its modifiers and
 * becomes furious.
 */
import type { EliteEnemy, Point } from '../types/index.ts';
import { sounds } from '../core/sound.ts';
import { hypot } from '../core/utils.ts';
import { emitParticles, emitRing } from '../game/effects.ts';
import { state } from '../game/state.ts';
import { showMessage } from '../ui/hud.ts';
import { cellAt, isCellOpen } from '../world/grid.ts';
import { isUsingCord, isWaitingForCord, snapCord, tieCord } from './cord.ts';

const FURIOUS_SPEED = 1.35;
/** Share of its health that the one who is left gets back. */
const FURIOUS_HEAL_SHARE = 0.3;
export const FURY_COLOR = '#ff4a2e';
/** How far from the player each waits, on its own side. */
const FLANK_DISTANCE = 150;
const ARRIVAL_DISTANCE = 12;

/** Ties two elites of a pack together. They share its modifiers between them. */
export function pairTwins(first: EliteEnemy, second: EliteEnemy) {
  const { modifiers } = first.pack;
  first.modifiers = modifiers.filter((_, index) => index % 2 === 0);
  second.modifiers = modifiers.filter((_, index) => index % 2 === 1);
  first.twin = second;
  second.twin = first;
  second.isDarkTwin = true;
  tieCord(first, second);
}

/** Only one of them leaps at a time, and neither once it is time for their cord. */
export function mayTwinLeap(enemy: EliteEnemy) {
  const { twin } = enemy;
  const isOtherLeaping = Boolean(twin && !twin.isDead && twin.leap);
  return !isOtherLeaping && !isUsingCord(enemy) && !isWaitingForCord(enemy);
}

/**
 * The way to the side of the player that is opposite its twin, or null if there is no room. Once it
 * is there it waits for its turn to leap.
 */
export function flankingDirection(enemy: EliteEnemy): Point | null {
  const { twin } = enemy;
  if (!twin || twin.isDead) {
    return null;
  }
  const { hero } = state;
  const awayX = hero.x - twin.x;
  const awayY = hero.y - twin.y;
  const length = hypot(awayX, awayY) || 1;
  const x = hero.x + (awayX / length) * FLANK_DISTANCE;
  const y = hero.y + (awayY / length) * FLANK_DISTANCE;
  if (!isCellOpen(cellAt(x, y))) {
    return null;
  }
  const distance = hypot(x - enemy.x, y - enemy.y);
  return distance < ARRIVAL_DISTANCE
    ? [0, 0]
    : [(x - enemy.x) / distance, (y - enemy.y) / distance];
}

/** Called when one of them dies. */
export function enrageTwinOf({ twin }: EliteEnemy) {
  if (!twin || twin.isDead) {
    return;
  }
  twin.isFurious = true;
  twin.modifiers = twin.pack.modifiers; // those of its twin as well
  twin.speed *= FURIOUS_SPEED;
  twin.health = Math.min(twin.maxHealth, twin.health + twin.maxHealth * FURIOUS_HEAL_SHARE);
  twin.abilityCooldown = 0.4;
  snapCord(twin);
  emitRing(twin.x, twin.y, 120, 0.5, FURY_COLOR, true);
  emitParticles(twin.x, twin.y, FURY_COLOR, 16);
  sounds.yellow();
  showMessage('The other twin is furious');
}
