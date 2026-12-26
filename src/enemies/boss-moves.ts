/**
 * What all bosses have in common. A boss is always in one state, and each state has a function
 * that runs every tick while he is in it. Walking ends by starting an attack; attacks end by
 * leaving him stuck for a moment, which is the player's opening.
 */
import type { BossAttackId, BossEnemy, BossFight, BossState, HordeKind } from '../types/index.ts';
import { sounds } from '../core/sound.ts';
import { hypot, random, randomBetween } from '../core/utils.ts';
import { damageHero } from '../game/combat.ts';
import { emitParticles, emitRing, shakeScreen } from '../game/effects.ts';
import { bossOf, enemyDamageScale, hasRouteEffect, state } from '../game/state.ts';
import { showMessage } from '../ui/hud.ts';
import { directionToHero, keepOnGround } from '../world/paths.ts';
import { clampToArena, getArena } from './arena.ts';

export type BossAttack = (boss: BossEnemy, fight: BossFight) => void;
type StateUpdate = (boss: BossEnemy, fight: BossFight, deltaSeconds: number) => void;

interface Helper {
  kind: HordeKind;
  isDrowned?: boolean;
  isIronclad?: boolean;
}

/** Everything that sets one boss apart from another, besides his numbers. */
export interface BossBehavior {
  /** The states that do something. In the others he only waits until he can walk again. */
  states: Partial<Record<BossState, StateUpdate>>;
  /** States in which touching him hurts. */
  touchableStates: BossState[];
  /** Runs every tick before he moves, even before he has landed. */
  updateSurroundings: (fight: BossFight, deltaSeconds: number) => void;
  /** Anything special about the start of a phase. */
  startPhase?: (boss: BossEnemy, fight: BossFight) => void;
  /** Called when he falls. */
  finish?: (fight: BossFight) => void;
  /** Picks one of the monsters that come when he calls for help. */
  pickHelper: () => Helper;
}

/** His feet need this much room at the edge and around columns. */
export const FOOT_RADIUS = 34;
/** The line he will charge along stops following the player this long before he goes. */
const CHARGE_LOCK_SECONDS = 0.35;
const PATIENCE_WITH_PARTNER = 1.8;
/** Seconds both are stunned when one charges into the other. */
const COLLISION_SECONDS = 2.6;

export function setBossState(fight: BossFight, newState: BossState, seconds: number) {
  fight.state = newState;
  fight.stateSeconds = seconds;
}

/** Leaves him stuck where he is, open to attack. */
export function getStuck(fight: BossFight) {
  setBossState(fight, 'stuck', bossOf(fight).stuckSeconds[fight.phase]);
}

/** Whether another boss fights beside him. */
export function hasLivingPartner({ partner }: BossFight) {
  return partner !== null && !partner.isWon;
}

/** Lets him walk after the player until his next attack. */
export function startWalking(fight: BossFight) {
  const seconds = bossOf(fight).walkSeconds[fight.phase];
  // two at once take their time, so that their attacks can be told apart
  const patience = hasLivingPartner(fight) ? PATIENCE_WITH_PARTNER : 1;
  setBossState(fight, 'walk', seconds * patience);
}

/** Counts the repeat that just ended, and returns whether another should follow. */
export function hasRepeatsLeft(fight: BossFight) {
  fight.repeatsLeft--;
  return fight.repeatsLeft > 0;
}

/** Where to aim: at the player, or by the given chance at where they are heading. */
export function pickTarget(leadSeconds: number, leadChance = 0.5) {
  const { hero } = state;
  const lookAhead = random() < leadChance ? leadSeconds * randomBetween(0.7, 1) : 0;
  const target = {
    x: hero.x + hero.velocityX * lookAhead,
    y: hero.y + hero.velocityY * lookAhead,
  };
  clampToArena(target, getArena().radius - 60);
  return target;
}

/**
 * Picks an attack. Every one comes once before any comes again, and never the same one twice in a
 * row. `available` is only used when all have been through.
 */
export function pickNextAttack(fight: BossFight, available: BossAttackId[]) {
  if (fight.attackBag.length === 0) {
    fight.attackBag = available.sort(() => random() - 0.5);
    if (fight.attackBag.at(-1) === fight.lastAttack) {
      fight.attackBag.reverse();
    }
  }
  const attack = fight.attackBag.pop()!;
  fight.lastAttack = attack;
  return attack;
}

export function walkTowardsHero(boss: BossEnemy, fight: BossFight, deltaSeconds: number) {
  const { hero } = state;
  const dx = hero.x - boss.x;
  const dy = hero.y - boss.y;
  const distance = hypot(dx, dy) || 1;
  if (distance <= boss.radius + 22) {
    return;
  }
  const way = distance > 150 ? directionToHero(boss) : null;
  const [directionX, directionY] = way ?? [dx / distance, dy / distance];
  const phaseFactor = 1 + 0.12 * fight.phase;
  const slowFactor = boss.slowSeconds > 0 ? 0.75 : 1;
  const curseFactor = hasRouteEffect('swift') ? 1.2 : 1;
  const speed = bossOf(fight).speed * phaseFactor * slowFactor * curseFactor;
  boss.x += directionX * speed * deltaSeconds;
  boss.y += directionY * speed * deltaSeconds;
  boss.walkCycle += deltaSeconds * speed * 0.05;
  keepOnGround(boss, FOOT_RADIUS);
  clampToArena(boss, getArena().radius - 30);
}

/** The line follows the player at first, and then holds still just before he goes. */
export function updateAim(boss: BossEnemy, fight: BossFight) {
  if (fight.stateSeconds > CHARGE_LOCK_SECONDS || fight.chargeAngle === null) {
    fight.chargeAngle = Math.atan2(state.hero.y - boss.y, state.hero.x - boss.x);
  }
  if (fight.stateSeconds <= 0) {
    setBossState(fight, 'charge', 2);
    fight.hasChargeHit = false;
    sounds.dash();
  }
}

/** Rushes along the line, and hits the player at most once on the way. */
export function rushAlongLine(
  boss: BossEnemy,
  fight: BossFight,
  { speed, damage }: { speed: number; damage: number },
  deltaSeconds: number,
) {
  const { hero } = state;
  const angle = fight.chargeAngle ?? 0;
  boss.x += Math.cos(angle) * speed * deltaSeconds;
  boss.y += Math.sin(angle) * speed * deltaSeconds;
  shakeScreen(3);
  const isTouchingHero = hypot(hero.x - boss.x, hero.y - boss.y) < boss.radius + 16;
  if (isTouchingHero && !fight.hasChargeHit) {
    fight.hasChargeHit = damageHero(damage * enemyDamageScale(), 'boss charge', boss);
  }
}

/**
 * Two bosses are their own best answer: a charge that hits the other one stuns them both. Returns
 * whether it did.
 */
export function hasHitPartner(boss: BossEnemy, fight: BossFight) {
  const { partner } = fight;
  const other = partner?.boss;
  if (!other || !hasLivingPartner(fight) || other.isBuried || other.leap?.phase === 'air') {
    return false;
  }
  if (hypot(other.x - boss.x, other.y - boss.y) > boss.radius + other.radius) {
    return false;
  }
  for (const each of [fight, partner!]) {
    each.chargeAngle = null;
    each.boss!.leap = null;
    each.boss!.castSeconds = 0;
    setBossState(each, 'crash', COLLISION_SECONDS);
    if (each.lampOffSeconds !== null) {
      each.lampOffSeconds = Math.max(each.lampOffSeconds, COLLISION_SECONDS + 1);
    }
    emitRing(each.boss!.x, each.boss!.y, 150, 0.35, bossOf(each).colors[0]);
    emitParticles(each.boss!.x, each.boss!.y, bossOf(each).colors[0], 16);
  }
  state.screenShake = 18;
  state.bossCrashes++;
  sounds.slam();
  sounds.toll();
  showMessage('They ran into each other! Hit them now');
  return true;
}

/** Ends a charge that hit nothing. Another one may follow. */
export function endCharge(fight: BossFight) {
  fight.chargeAngle = null;
  state.screenShake = 8;
  sounds.slam();
  if (hasRepeatsLeft(fight)) {
    setBossState(fight, 'aim', 0.8);
  } else {
    getStuck(fight);
  }
}

/** Lets things land on their marked spots. */
export function updateHazards(fight: BossFight, deltaSeconds: number) {
  const { hero } = state;
  for (const hazard of fight.hazards) {
    hazard.secondsLeft -= deltaSeconds;
    if (hazard.secondsLeft > 0) {
      continue;
    }
    sounds.slam();
    shakeScreen(hazard.kind ? 3 : 12);
    emitRing(hazard.x, hazard.y, hazard.radius, 0.25, '#fff3e0', true);
    if (hypot(hero.x - hazard.x, hero.y - hazard.y) < hazard.radius + 6) {
      damageHero(hazard.damage * enemyDamageScale(), hazard.name);
    }
    if (state.isOver) {
      return;
    }
  }
  fight.hazards = fight.hazards.filter((hazard) => hazard.secondsLeft > 0);
}
