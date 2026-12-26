/**
 * What the ride does to everyone aboard. Bends throw things to one side, and monsters off the
 * train. Low beams sweep over it, and only miss those who dodge or stand beside them.
 */
import type { Beam, Bend, Enemy, Ride } from '../types/index.ts';
import { sounds } from '../core/sound.ts';
import { pickRandom, random } from '../core/utils.ts';
import { hangFromChain, isHanging } from '../enemies/hauler.ts';
import { damageEnemy, damageHero, killEnemy } from '../game/combat.ts';
import { emitParticles } from '../game/effects.ts';
import { addToTally, enemyDamageScale, enemyHealthScale, state } from '../game/state.ts';
import { TUNING } from '../tuning.ts';
import { showMessage } from '../ui/hud.ts';
import { endWagonFire } from './burning-wagon.ts';
import { distanceToGround } from './geometry.ts';
import { keepOnGround } from './paths.ts';
import { TRAIN_HALF_LENGTH, TRAIN_HALF_WIDTH, TRAIN_SPEED } from './train.ts';
import { shortenTunnel } from './tunnel.ts';

const BEND_WARNING_SECONDS = 1.5;
const BEND_SECONDS = 2.4;
/** Slower than the player walks, so they can always hold their place. */
const HERO_SLIDE_SPEED = 115;
const MONSTER_SLIDE_SPEED = 165;
/** Brutes and elites are heavy, and slide less. */
const HEAVY_SHARE = 0.55;
const HERO_RADIUS = 15;
const EDGE_DAMAGE = 9;
/** Elites hold on to the edge, but it hurts: the share of their health it costs. */
const ELITE_EDGE_SHARE = 0.08;
const ELITE_STUN_SECONDS = 1.1;
/** Haulers fall all the way, and hang from their chain. */
const HANGING_SECONDS = 3;
const SECONDS_BETWEEN_SHOUTS = 0.5;
/** Something this close to the edge is over it. */
const EDGE_MARGIN = 3;

/** How far ahead of the train a beam starts. */
const BEAM_DISTANCE = 1050;
const BEAM_DAMAGE = 17;
/** Enough for every ordinary monster but the toughest, before the health scale. */
const BEAM_MONSTER_DAMAGE = 34;
const BEAM_ELITE_SHARE = 0.08;
const BEAM_KNOCKBACK = 420;
const BEAM_STUN_SECONDS = 0.6;
/** A dodge keeps the player low for this long after it ends, so that it need not be perfect. */
const DUCK_SECONDS = 0.25;
/** Chance that a beam only reaches over one side of the train. */
const HALF_BEAM_CHANCE = 0.4;
/** How far half a beam reaches past the middle. */
const HALF_BEAM_OVERLAP = 15;

// ---------- bends ----------

export function startBend(ride: Ride, side = random() < 0.5 ? 1 : -1) {
  ride.bend = { side, warningSeconds: BEND_WARNING_SECONDS, slideSeconds: BEND_SECONDS };
  sounds.brakes();
  showMessage('Sharp bend!');
}

/** Whether a bend is throwing things around right now, and not only announced. */
export function isSliding(bend: Bend | null): bend is Bend {
  return bend !== null && bend.warningSeconds <= 0;
}

function updateBend(ride: Ride, bend: Bend, deltaSeconds: number) {
  if (bend.warningSeconds > 0) {
    bend.warningSeconds -= deltaSeconds;
    return;
  }
  bend.slideSeconds -= deltaSeconds;
  state.screenShake = Math.max(state.screenShake, 1.6);
  slideHero(bend, deltaSeconds);
  for (const enemy of state.enemies) {
    if (state.isOver) {
      return;
    }
    if (!enemy.isDead && !isInAir(enemy)) {
      slideEnemy(ride, bend, enemy, deltaSeconds);
    }
  }
  if (bend.slideSeconds <= 0) {
    ride.bend = null;
  }
}

function isInAir(enemy: Enemy) {
  return enemy.leap?.phase === 'air';
}

/** The ends of the train are edges as well, but nobody is thrown towards those. */
function isOverEdge(x: number, y: number, radius: number, side: number) {
  const isOnOuterSide = x * side > TRAIN_HALF_WIDTH / 2;
  const toEdge = distanceToGround(state.map.ground, x, y);
  return isOnOuterSide && toEdge > -radius - EDGE_MARGIN;
}

function slideHero({ side }: Bend, deltaSeconds: number) {
  const { hero } = state;
  hero.x += side * HERO_SLIDE_SPEED * deltaSeconds;
  const canHurt = !state.ride?.magnet && state.time > hero.nextFireHitAt;
  if (canHurt && isOverEdge(hero.x, hero.y, HERO_RADIUS, side)) {
    hero.nextFireHitAt = state.time + TUNING.burnInterval;
    emitParticles(hero.x, hero.y, '#ffd98a', 5);
    damageHero(EDGE_DAMAGE * enemyDamageScale(), 'edge of the train');
  }
  keepOnGround(hero, HERO_RADIUS);
  // otherwise monsters would aim ahead of where the slide takes the player
  hero.previousX = hero.x;
}

function slideEnemy(ride: Ride, bend: Bend, enemy: Enemy, deltaSeconds: number) {
  const isHeavy = enemy.elite !== undefined || enemy.kind === 'brute';
  const radius = Math.min(enemy.radius, 20);
  enemy.x += bend.side * MONSTER_SLIDE_SPEED * (isHeavy ? HEAVY_SHARE : 1) * deltaSeconds;
  if (!isOverEdge(enemy.x, enemy.y, radius, bend.side)) {
    return;
  }
  if (enemy.elite) {
    keepOnGround(enemy, radius);
    if (enemy.kind === 'hauler' && !isHanging(enemy)) {
      hangFromChain(enemy, HANGING_SECONDS);
    } else if (enemy.stunSeconds <= 0) {
      enemy.stunSeconds = ELITE_STUN_SECONDS;
      hurtByShare(enemy, ELITE_EDGE_SHARE, 'edge of the train');
    }
    return;
  }
  throwOff(ride, enemy);
}

function hurtByShare(enemy: Enemy, share: number, source: string) {
  damageEnemy(enemy, enemy.maxHealth * share, { isRaw: true, ignoresBonuses: true, source });
}

/** It counts as slain, and leaves its XP behind. */
function throwOff(ride: Ride, enemy: Enemy) {
  addToTally(state.damageDealt, 'edge of the train', enemy.health);
  if (ride.shoutCooldown <= 0) {
    ride.shoutCooldown = SECONDS_BETWEEN_SHOUTS;
    state.floatingTexts.push({
      x: enemy.x,
      y: enemy.y,
      height: 40,
      text: 'Overboard!',
      secondsLeft: 0.8,
      isCritical: true,
    });
  }
  killEnemy(enemy, { source: 'edge of the train' });
}

// ---------- beams ----------

type BeamReach = 'all' | 'left' | 'right';

function pickBeamReach(): BeamReach {
  return random() < HALF_BEAM_CHANCE ? pickRandom(['left', 'right'] as const) : 'all';
}

/** Hangs a beam over the track ahead: over the whole train, or over one half of it. */
export function hangBeam(ride: Ride, covered = pickBeamReach()) {
  ride.beams.push({
    y: -BEAM_DISTANCE,
    startX: covered === 'right' ? -HALF_BEAM_OVERLAP : -TRAIN_HALF_WIDTH,
    endX: covered === 'left' ? HALF_BEAM_OVERLAP : TRAIN_HALF_WIDTH,
    hasPassedHero: false,
  });
  sounds.whistle();
}

function reachesOver(beam: Beam, x: number) {
  return x > beam.startX && x < beam.endX;
}

function updateBeam(ride: Ride, beam: Beam, deltaSeconds: number) {
  const previousY = beam.y;
  beam.y += TRAIN_SPEED * deltaSeconds;
  for (const enemy of state.enemies) {
    const isPassing = enemy.y > previousY && enemy.y <= beam.y;
    if (isPassing && !enemy.isDead && reachesOver(beam, enemy.x)) {
      hitEnemyWithBeam(enemy);
    }
  }
  const { hero } = state;
  if (!beam.hasPassedHero && beam.y >= hero.y) {
    beam.hasPassedHero = true;
    if (reachesOver(beam, hero.x)) {
      hitHeroWithBeam(ride);
    }
  }
}

function hitEnemyWithBeam(enemy: Enemy) {
  emitParticles(enemy.x, enemy.y, '#c98a55', 3);
  if (enemy.elite) {
    hurtByShare(enemy, BEAM_ELITE_SHARE, 'low beam');
    return;
  }
  damageEnemy(enemy, BEAM_MONSTER_DAMAGE * enemyHealthScale(), {
    isRaw: true,
    ignoresBonuses: true,
    source: 'low beam',
  });
  enemy.knockbackY += BEAM_KNOCKBACK;
  enemy.stunSeconds = Math.max(enemy.stunSeconds, BEAM_STUN_SECONDS);
}

function hitHeroWithBeam({ duckSeconds, magnet }: Ride) {
  const { hero } = state;
  if (magnet) {
    return;
  }
  if (duckSeconds > 0 && hero.dashSeconds <= 0) {
    addToTally(state.attacksDodged, 'low beam');
    return;
  }
  if (damageHero(BEAM_DAMAGE * enemyDamageScale(), 'low beam')) {
    state.screenShake = 12;
    emitParticles(hero.x, hero.y, '#c98a55', 10);
  }
}

// ---------- both ----------

/** Calls off what has not reached the train yet, so that nothing hits the player after a menu. */
export function cancelTwists(ride: Ride) {
  ride.beams = ride.beams.filter(({ y }) => y > -TRAIN_HALF_LENGTH);
  if (!isSliding(ride.bend)) {
    ride.bend = null;
  }
  shortenTunnel(ride);
  endWagonFire(ride);
}

/** Moves everything that comes with the track. Runs after the monsters have moved. */
export function updateTwists(deltaSeconds: number) {
  const { ride, hero } = state;
  if (!ride) {
    return;
  }
  ride.shoutCooldown -= deltaSeconds;
  ride.duckSeconds = hero.dashSeconds > 0 ? DUCK_SECONDS : ride.duckSeconds - deltaSeconds;
  if (ride.bend) {
    updateBend(ride, ride.bend, deltaSeconds);
  }
  for (const beam of ride.beams) {
    if (state.isOver) {
      return;
    }
    updateBeam(ride, beam, deltaSeconds);
  }
  ride.beams = ride.beams.filter(({ y }) => y < TRAIN_HALF_LENGTH + 400);
}
