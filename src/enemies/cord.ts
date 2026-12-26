/**
 * The burning cord that ties the Twins together. They leap at the same time, one to each side of
 * the player, and land with it pulled tight, so that it burns whoever stands on the line. Every
 * second time they then run around the middle with it. The one who is left swings its loose end.
 */
import type { Cord, EliteEnemy, Point } from '../types/index.ts';
import { sounds } from '../core/sound.ts';
import { hypot, random, randomBetween, TAU } from '../core/utils.ts';
import { damageHero } from '../game/combat.ts';
import { emitParticles, emitRing } from '../game/effects.ts';
import { addToTally, state } from '../game/state.ts';
import { closestPointOnLine } from '../world/geometry.ts';
import { cellAt, isCellOpen } from '../world/grid.ts';
import { keepOnGround } from '../world/paths.ts';

export const CORD_COLOR = '#ff7a2e';
const TWIN_RADIUS = 17;
const HERO_RADIUS = 15;
/** Half the thickness of what burns. */
const CORD_RADIUS = 7;
/** They begin when both of them are this close to the player. */
const MAX_START_DISTANCE = 390;
/** Half the length of the cord when it is tight, or a little less where there is no room. */
const REACHES = [130, 110, 90];
/** Other directions to try if the best one leads off the ground, in radians. */
const ANGLE_OFFSETS = [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.57];

/** The line is marked for this long. In the last part of it, both are in the air. */
export const PULL_SECONDS = 0.8;
export const JUMP_SECONDS = 0.34;
const BURN_SECONDS = 0.85;
const SECONDS_BETWEEN_BURNS = 0.5;
const BURN_DAMAGE_MULTIPLIER = 0.8;

export const BRACE_SECONDS = 0.5;
export const SPIN_SECONDS = 0.75;
const SPIN_DAMAGE_MULTIPLIER = 1.4;
/** They are dizzy afterwards, which is the moment to hit back. */
const DIZZY_SECONDS = 1.1;

export const LASH_WIND_UP_SECONDS = 0.5;
export const LASH_SECONDS = 0.28;
export const LASH_RADIUS = 120;
const LASH_DAMAGE_MULTIPLIER = 1.3;

/** They stop leaping to get into position, but not for longer than this. */
const MAX_WAIT_SECONDS = 2.5;
const FIRST_COOLDOWN = 1.5;
const COOLDOWN: [min: number, max: number] = [2.6, 3.8];
const LASH_COOLDOWN: [min: number, max: number] = [1.8, 2.8];

/** A new cord between two twins, who both hold on to it. The first of them moves it. */
export function tieCord(first: EliteEnemy, second: EliteEnemy) {
  const cord: Cord = {
    owner: first,
    phase: 'slack',
    secondsLeft: FIRST_COOLDOWN,
    useCount: 0,
    centerX: 0,
    centerY: 0,
    reach: 0,
    angle: 0,
    turn: 1,
    nextHitAt: 0,
  };
  first.cord = cord;
  second.cord = cord;
}

/** Leaves the cord to the last of them, who only has one end to swing. */
export function snapCord(survivor: EliteEnemy) {
  const { cord } = survivor;
  if (cord) {
    cord.owner = survivor;
    slacken(cord, LASH_COOLDOWN);
    emitParticles(survivor.x, survivor.y, CORD_COLOR, 10);
  }
}

/** Whether a twin is busy with the cord, and so neither walks nor leaps. */
export function isUsingCord({ cord }: EliteEnemy) {
  return cord !== undefined && cord.phase !== 'slack';
}

/** Whether they are about to use the cord, and are only waiting for the right moment. */
export function isWaitingForCord({ cord, twin }: EliteEnemy) {
  return Boolean(cord && twin && !twin.isDead && cord.phase === 'slack' && cord.secondsLeft <= 0);
}

function slacken(cord: Cord, cooldown: [min: number, max: number]) {
  cord.phase = 'slack';
  cord.secondsLeft = randomBetween(...cooldown);
}

function begin(cord: Cord, phase: Cord['phase'], seconds: number) {
  cord.phase = phase;
  cord.secondsLeft = seconds;
  cord.nextHitAt = 0;
}

/** Carries on with whatever they do with the cord. Only its owner calls this. */
export function updateCord(cord: Cord, deltaSeconds: number) {
  const { owner } = cord;
  cord.secondsLeft -= deltaSeconds;
  const isDone = cord.secondsLeft <= 0;
  switch (cord.phase) {
    case 'slack':
      if (isDone) {
        useCord(cord);
      }
      break;
    case 'pull':
      pullTight(cord, deltaSeconds);
      break;
    case 'burn':
      burn(cord);
      break;
    case 'brace':
      if (isDone) {
        begin(cord, 'spin', SPIN_SECONDS);
        sounds.dash();
      }
      break;
    case 'spin':
      spin(cord, deltaSeconds);
      break;
    case 'windUp':
      if (isDone) {
        lash(cord, owner);
      }
      break;
    case 'lash':
      if (isDone) {
        slacken(cord, LASH_COOLDOWN);
      }
      break;
  }
}

/** They crouch while the line is marked, and leap to both ends of it at the last moment. */
function pullTight(cord: Cord, deltaSeconds: number) {
  if (cord.secondsLeft < JUMP_SECONDS) {
    moveToEnds(cord, deltaSeconds, 15);
  }
  if (cord.secondsLeft <= 0) {
    begin(cord, 'burn', BURN_SECONDS);
    emitRing(cord.centerX, cord.centerY, cord.reach, 0.25, CORD_COLOR);
    sounds.slam();
    sounds.burning();
  }
}

function burn(cord: Cord) {
  hitHeroOnCord(cord, 'burning cord', BURN_DAMAGE_MULTIPLIER);
  if (cord.secondsLeft > 0) {
    return;
  }
  if (cord.useCount % 2 === 0) {
    begin(cord, 'brace', BRACE_SECONDS);
    addToTally(state.enemyAttacks, 'cord sweep');
  } else {
    slacken(cord, COOLDOWN);
  }
}

function useCord(cord: Cord) {
  const { owner } = cord;
  const { twin } = owner;
  if (!twin || twin.isDead) {
    prepareLash(cord, owner);
    return;
  }
  if (cord.secondsLeft < -MAX_WAIT_SECONDS) {
    slacken(cord, COOLDOWN);
    return;
  }
  const { hero } = state;
  const areReady = [owner, twin].every(
    ({ leap, stunSeconds, x, y }) =>
      !leap && stunSeconds <= 0 && hypot(hero.x - x, hero.y - y) < MAX_START_DISTANCE,
  );
  if (!areReady || !chooseLine(cord, owner, twin)) {
    return;
  }
  cord.useCount++;
  begin(cord, 'pull', PULL_SECONDS);
  addToTally(state.enemyAttacks, 'burning cord');
  sounds.crouch();
}

/** Marks a line through the player, across the way from the Twins to them. False without room. */
function chooseLine(cord: Cord, owner: EliteEnemy, twin: EliteEnemy) {
  const { hero } = state;
  const leadSeconds = random() < 0.5 ? PULL_SECONDS * randomBetween(0.5, 0.9) : 0;
  const centerX = hero.x + hero.velocityX * leadSeconds;
  const centerY = hero.y + hero.velocityY * leadSeconds;
  const toHeroX = hero.x - (owner.x + twin.x) / 2;
  const toHeroY = hero.y - (owner.y + twin.y) / 2;
  const isBetweenThem = hypot(toHeroX, toHeroY) < 60;
  const bestAngle = isBetweenThem
    ? Math.atan2(owner.y - twin.y, owner.x - twin.x)
    : Math.atan2(toHeroX, -toHeroY);
  for (const reach of REACHES) {
    for (const offset of ANGLE_OFFSETS) {
      const angle = bestAngle + offset;
      const dx = Math.cos(angle) * reach;
      const dy = Math.sin(angle) * reach;
      const hasRoom = [1, -1].every((side) =>
        isCellOpen(cellAt(centerX + dx * side, centerY + dy * side)),
      );
      if (hasRoom) {
        // the owner goes to the end that is closer to it
        const isOwnerCloser = (owner.x - twin.x) * dx + (owner.y - twin.y) * dy >= 0;
        cord.angle = isOwnerCloser ? angle : angle + Math.PI;
        cord.turn = random() < 0.5 ? 1 : -1;
        Object.assign(cord, { centerX, centerY, reach });
        return true;
      }
    }
  }
  return false;
}

/** Where on the marked circle one of them belongs: the owner on side 1, and its twin on side -1. */
export function cordEnd({ centerX, centerY, reach, angle }: Cord, side: 1 | -1): Point {
  return [centerX + Math.cos(angle) * reach * side, centerY + Math.sin(angle) * reach * side];
}

/** Moves both towards their ends of the line, faster the farther away they are. */
function moveToEnds(cord: Cord, deltaSeconds: number, eagerness: number) {
  const { owner } = cord;
  const share = Math.min(1, deltaSeconds * eagerness);
  for (const [enemy, side] of [
    [owner, 1],
    [owner.twin!, -1],
  ] as const) {
    const [x, y] = cordEnd(cord, side);
    enemy.x += (x - enemy.x) * share;
    enemy.y += (y - enemy.y) * share;
    keepOnGround(enemy, TWIN_RADIUS);
  }
}

/** How far the player is from the line between the two of them. */
export function distanceToCord({ owner }: Cord) {
  const { hero } = state;
  const { twin } = owner;
  if (!twin) {
    return Infinity;
  }
  const point = closestPointOnLine(owner.x, owner.y, twin.x, twin.y, hero.x, hero.y);
  return hypot(hero.x - point.x, hero.y - point.y);
}

function hitHeroOnCord(cord: Cord, source: string, damageMultiplier: number) {
  if (state.time < cord.nextHitAt || distanceToCord(cord) > CORD_RADIUS + HERO_RADIUS) {
    return;
  }
  if (damageHero(cord.owner.damage * damageMultiplier, source, cord.owner)) {
    cord.nextHitAt = state.time + SECONDS_BETWEEN_BURNS;
    emitParticles(state.hero.x, state.hero.y, CORD_COLOR, 8);
  }
}

/** Half a turn around the middle, after which they have swapped sides. */
function spin(cord: Cord, deltaSeconds: number) {
  const { owner } = cord;
  const twin = owner.twin!;
  cord.angle += ((cord.turn * TAU) / 2 / SPIN_SECONDS) * deltaSeconds;
  moveToEnds(cord, deltaSeconds, 20);
  hitHeroOnCord(cord, 'cord sweep', SPIN_DAMAGE_MULTIPLIER);
  if (cord.secondsLeft <= 0) {
    owner.stunSeconds = DIZZY_SECONDS;
    twin.stunSeconds = DIZZY_SECONDS;
    slacken(cord, COOLDOWN);
    sounds.slam();
  }
}

function prepareLash(cord: Cord, owner: EliteEnemy) {
  const distance = hypot(state.hero.x - owner.x, state.hero.y - owner.y);
  if (owner.leap || owner.stunSeconds > 0 || distance > LASH_RADIUS + 30) {
    return;
  }
  begin(cord, 'windUp', LASH_WIND_UP_SECONDS);
  addToTally(state.enemyAttacks, 'cord lash');
  sounds.crouch();
}

function lash(cord: Cord, owner: EliteEnemy) {
  const { hero } = state;
  begin(cord, 'lash', LASH_SECONDS);
  emitRing(owner.x, owner.y, LASH_RADIUS, 0.25, CORD_COLOR, true);
  sounds.dash();
  if (hypot(hero.x - owner.x, hero.y - owner.y) < LASH_RADIUS + 8) {
    damageHero(owner.damage * LASH_DAMAGE_MULTIPLIER, 'cord lash', owner);
  }
}
