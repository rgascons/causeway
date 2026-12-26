/**
 * The Hauler, a yellow elite who does not come to the player: he throws a hook on a chain and
 * brings them to him. If it misses, it sticks in the floor and he is helpless for a moment. Then
 * he pulls it back, and every ordinary monster in its way comes along.
 */
import type { EliteEnemy, Enemy, Hook, Position } from '../types/index.ts';
import { sounds } from '../core/sound.ts';
import { hypot, random, randomBetween } from '../core/utils.ts';
import { damageHero } from '../game/combat.ts';
import { emitParticles, emitRing, shakeScreen } from '../game/effects.ts';
import { addToTally, state } from '../game/state.ts';
import { cellAt, isCellOpen } from '../world/grid.ts';
import { keepOnGround } from '../world/paths.ts';

export const HOOK_RANGE = 430;
/** Closer than this he just hits. */
const MIN_THROW_DISTANCE = 115;
export const HOOK_AIM_SECONDS = 0.8;
/** His aim follows the player until this long before the throw. From then on it is fixed. */
export const HOOK_LOCK_SECONDS = 0.32;
const HOOK_SPEED = 1500;
/** How far from its middle the hook catches the player, and monsters on its way back. */
const CATCH_RADIUS = 27;
const DRAG_RADIUS = 52;
const HOOK_DAMAGE_SHARE = 0.5;

const REEL_SPEED = 600;
const RETURN_SPEED = 950;
/** He gives up if something keeps the player from reaching him for this long. */
const MAX_REEL_SECONDS = 1.6;
const SWING_DISTANCE = 66;
export const SWING_SECONDS = 0.5;
export const SWING_RADIUS = 92;
const SWING_DAMAGE_MULTIPLIER = 1.7;

/** How long he is helpless after a miss, and after the player tore free. */
const MISS_SECONDS = 1.4;
const TORN_FREE_SECONDS = 0.9;
const COOLDOWN: [min: number, max: number] = [1.4, 2.6];
const HERO_RADIUS = 15;
const HOOK_COLOR = '#d5dbe2';

/** What damage is multiplied by while he hangs over the edge of the train. */
const HANGING_MULTIPLIER = 2;

export function isHanging(enemy: Enemy) {
  return (enemy.hangingUntil ?? 0) > state.time;
}

export function hangingMultiplier(enemy: Enemy) {
  return isHanging(enemy) ? HANGING_MULTIPLIER : 1;
}

/** Whether the hook can fly from one place to another without hitting anything. */
function hasClearLine(from: Position, directionX: number, directionY: number, distance: number) {
  for (let step = 40; step < distance; step += 40) {
    if (!isCellOpen(cellAt(from.x + directionX * step, from.y + directionY * step))) {
      return false;
    }
  }
  return true;
}

/** The direction to the player, or to where they will be when the hook gets there. */
function directionToAim(hauler: EliteEnemy, leadSeconds: number) {
  const { hero } = state;
  const dx = hero.x + hero.velocityX * leadSeconds - hauler.x;
  const dy = hero.y + hero.velocityY * leadSeconds - hauler.y;
  const distance = hypot(dx, dy) || 1;
  return { directionX: dx / distance, directionY: dy / distance, distance };
}

/** Starts to aim if the player is at the right distance and nothing is in the way. */
export function tryThrowHook(hauler: EliteEnemy, distance: number) {
  const isReady = hauler.stunSeconds <= 0 && (hauler.abilityCooldown ?? 0) <= 0;
  if (!isReady || distance < MIN_THROW_DISTANCE || distance > HOOK_RANGE) {
    return;
  }
  const { directionX, directionY } = directionToAim(hauler, 0);
  if (!hasClearLine(hauler, directionX, directionY, distance)) {
    return;
  }
  hauler.hook = {
    phase: 'aim',
    secondsLeft: HOOK_AIM_SECONDS,
    x: hauler.x,
    y: hauler.y,
    directionX,
    directionY,
    // half of the time he aims ahead of a player who keeps going
    leadSeconds: random() < 0.5 ? HOOK_LOCK_SECONDS * randomBetween(0.7, 1.1) : 0,
    caught: [],
  };
  addToTally(state.enemyAttacks, 'hook');
  sounds.crouch();
}

/** Carries on with a throw, whatever it has come to. He cannot walk until it is over. */
export function updateHook(hauler: EliteEnemy, hook: Hook, deltaSeconds: number) {
  hook.secondsLeft -= deltaSeconds;
  switch (hook.phase) {
    case 'aim':
      aim(hauler, hook);
      break;
    case 'fly':
      fly(hauler, hook, deltaSeconds);
      break;
    case 'reel':
      reelHeroIn(hauler, hook, deltaSeconds);
      break;
    case 'swing':
      swing(hauler, hook);
      break;
    case 'stuck':
      hauler.stunSeconds = Math.max(0, hook.secondsLeft);
      if (hook.secondsLeft <= 0) {
        hook.phase = 'return';
      }
      break;
    case 'return':
      pullBack(hauler, hook, deltaSeconds);
      break;
  }
}

function aim(hauler: EliteEnemy, hook: Hook) {
  hook.x = hauler.x;
  hook.y = hauler.y;
  if (hauler.stunSeconds > 0) {
    endThrow(hauler); // whatever stunned him spoiled his aim
  } else if (hook.secondsLeft > HOOK_LOCK_SECONDS) {
    const { directionX, directionY } = directionToAim(hauler, hook.leadSeconds);
    hook.directionX = directionX;
    hook.directionY = directionY;
  } else if (hook.secondsLeft <= 0) {
    hook.phase = 'fly';
    hook.secondsLeft = HOOK_RANGE / HOOK_SPEED;
    sounds.throwHook();
  }
}

function fly(hauler: EliteEnemy, hook: Hook, deltaSeconds: number) {
  const { hero } = state;
  hook.x += hook.directionX * HOOK_SPEED * deltaSeconds;
  hook.y += hook.directionY * HOOK_SPEED * deltaSeconds;
  const touchesHero = hypot(hero.x - hook.x, hero.y - hook.y) < CATCH_RADIUS + HERO_RADIUS;
  if (touchesHero && damageHero(hauler.damage * HOOK_DAMAGE_SHARE, 'hook', hauler)) {
    hook.phase = 'reel';
    hook.secondsLeft = MAX_REEL_SECONDS;
    if (hauler.modifiers.includes('freezing')) {
      hero.slowSeconds = 1.6;
    }
    return;
  }
  if (hook.secondsLeft <= 0 || !isCellOpen(cellAt(hook.x, hook.y))) {
    getStuck(hauler, hook, MISS_SECONDS);
    emitParticles(hook.x, hook.y, HOOK_COLOR, 8);
    sounds.clank();
  }
}

/** Ruthless items double how long monsters are helpless, and the Hauler is no exception. */
function getStuck(hauler: EliteEnemy, hook: Hook, seconds: number) {
  hook.phase = 'stuck';
  hook.secondsLeft = state.totals.ruthless ? seconds * 2 : seconds;
  if (hauler.modifiers.includes('burning')) {
    setChainOnFire(hauler, hook);
  }
}

function setChainOnFire(hauler: EliteEnemy, hook: Hook) {
  const length = hypot(hook.x - hauler.x, hook.y - hauler.y);
  for (let distance = 60; distance < length; distance += 58) {
    state.firePatches.push({
      x: hauler.x + hook.directionX * distance,
      y: hauler.y + hook.directionY * distance,
      radius: 30,
      secondsLeft: 2.2,
      isFriendly: false,
    });
  }
  sounds.burning();
}

/** Drags the player along until they arrive, or tear themselves free with a dodge. */
function reelHeroIn(hauler: EliteEnemy, hook: Hook, deltaSeconds: number) {
  const { hero } = state;
  hook.x = hero.x;
  hook.y = hero.y;
  if (hero.dashSeconds > 0) {
    emitRing(hero.x, hero.y, 60, 0.25, HOOK_COLOR);
    getStuck(hauler, hook, TORN_FREE_SECONDS);
    return;
  }
  const distance = hypot(hauler.x - hero.x, hauler.y - hero.y) || 1;
  if (distance <= SWING_DISTANCE || hook.secondsLeft <= 0) {
    hook.phase = 'swing';
    hook.secondsLeft = SWING_SECONDS;
    sounds.crouch();
    return;
  }
  const step = Math.min(REEL_SPEED * deltaSeconds, distance - SWING_DISTANCE + 1);
  hero.x += ((hauler.x - hero.x) / distance) * step;
  hero.y += ((hauler.y - hero.y) / distance) * step;
  keepOnGround(hero, HERO_RADIUS);
  hero.previousX = hero.x;
  hero.previousY = hero.y;
}

/** One heavy blow all around him, which is marked like a slam. */
function swing(hauler: EliteEnemy, hook: Hook) {
  hook.x = hauler.x;
  hook.y = hauler.y;
  if (hook.secondsLeft > 0) {
    return;
  }
  const { hero } = state;
  const isInReach = hypot(hero.x - hauler.x, hero.y - hauler.y) < SWING_RADIUS + 8;
  const hasHurt =
    isInReach && damageHero(hauler.damage * SWING_DAMAGE_MULTIPLIER, 'hauler swing', hauler);
  sounds.slam();
  shakeScreen(4);
  emitRing(hauler.x, hauler.y, SWING_RADIUS, 0.22, '#fff3e0', true);
  endThrow(hauler);
  hauler.stunSeconds = hasHurt ? 0.3 : TORN_FREE_SECONDS;
}

/** Brings the hook home, with every ordinary monster it meets, and drops them all in one pile. */
function pullBack(hauler: EliteEnemy, hook: Hook, deltaSeconds: number) {
  const distance = hypot(hauler.x - hook.x, hauler.y - hook.y);
  const step = RETURN_SPEED * deltaSeconds;
  if (distance <= step + SWING_DISTANCE) {
    endThrow(hauler);
    return;
  }
  hook.x += ((hauler.x - hook.x) / distance) * step;
  hook.y += ((hauler.y - hook.y) / distance) * step;
  for (const enemy of state.enemies) {
    const isNear = hypot(enemy.x - hook.x, enemy.y - hook.y) < DRAG_RADIUS;
    if (isNear && canBeDragged(enemy) && !hook.caught.includes(enemy)) {
      hook.caught.push(enemy);
    }
  }
  for (const enemy of hook.caught) {
    if (enemy.isDead) {
      continue;
    }
    // they gather around the hook, but keep a little distance from each other
    enemy.x += (hook.x - enemy.x) * 0.35;
    enemy.y += (hook.y - enemy.y) * 0.35;
    enemy.stunSeconds = Math.max(enemy.stunSeconds, 0.5);
    keepOnGround(enemy, Math.min(enemy.radius, 20));
  }
}

function canBeDragged(enemy: Enemy) {
  return !enemy.elite && !enemy.isBoss && !enemy.isBuried && !enemy.isIronclad && !enemy.leap;
}

function endThrow(hauler: EliteEnemy) {
  hauler.hook = null;
  hauler.abilityCooldown = randomBetween(...COOLDOWN);
}

/** On the train, a bend can throw him over the edge. He hangs from his chain until he is back. */
export function hangFromChain(hauler: Enemy, seconds: number) {
  if (hauler.hook) {
    endThrow(hauler as EliteEnemy);
  }
  hauler.hangingUntil = state.time + seconds;
  hauler.stunSeconds = seconds;
  state.floatingTexts.push({
    x: hauler.x,
    y: hauler.y,
    height: 90,
    text: 'Hanging!',
    secondsLeft: 1,
    isCritical: true,
  });
}
