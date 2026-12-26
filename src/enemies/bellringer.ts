/** What the Drowned Bellringer does: slams, charges, bells, orbs and frost. */
import type { BossAttackId, BossEnemy, BossFight } from '../types/index.ts';
import { sounds } from '../core/sound.ts';
import { angleDifference, hypot, random, randomBetween, TAU } from '../core/utils.ts';
import { BELLRINGER, BELLRINGER_SLAM } from '../data/boss.ts';
import { damageHero } from '../game/combat.ts';
import { emitRing } from '../game/effects.ts';
import { addToTally, enemyDamageScale, state } from '../game/state.ts';
import { showMessage } from '../ui/hud.ts';
import { keepOnGround } from '../world/paths.ts';
import { breakColumn, clampToArena, getArena } from './arena.ts';
import { findHoles, HOLE_RADIUS, leaveTrap } from './holes.ts';
import {
  type BossAttack,
  type BossBehavior,
  endCharge,
  FOOT_RADIUS,
  getStuck,
  hasHitPartner,
  hasRepeatsLeft,
  pickNextAttack,
  pickTarget,
  rushAlongLine,
  setBossState,
  startWalking,
  updateAim,
  walkTowardsHero,
} from './boss-moves.ts';

const CHARGE_SPEED = 900;
const FROST_SECONDS = 1.05;
/** A gap counts as safe if its middle, this far from the slam, is well inside the arena. */
const GAP_REACH = 230;
const GAP_EDGE_MARGIN = 45;
const GAP_SEARCH_STEP = 0.2;
const ORBS_PER_RING = 16;
const ORB_SPEED = 210;
/** How often a bell that is aimed falls where the player is heading, and not where they are. */
const BELL_LEAD_CHANCE = 0.8;

function startNextAttack(boss: BossEnemy, fight: BossFight) {
  const attacks: BossAttackId[] = ['slam', 'charge', 'bells', 'orbs'];
  if (fight.phase > 0) {
    attacks.push('frost');
  }
  BELLRINGER_ATTACKS[pickNextAttack(fight, attacks) as BellringerAttack](boss, fight);
}

function updateWalk(boss: BossEnemy, fight: BossFight, deltaSeconds: number) {
  walkTowardsHero(boss, fight, deltaSeconds);
  if (fight.stateSeconds <= 0) {
    startNextAttack(boss, fight);
  }
}

type BellringerAttack = 'slam' | 'charge' | 'bells' | 'orbs' | 'frost';

/** How each attack begins. */
export const BELLRINGER_ATTACKS: Record<BellringerAttack, BossAttack> = {
  slam: startSlam,
  charge: startCharge,
  bells: startBells,
  orbs: startOrbs,
  frost: startFrost,
};

// ---------- slam: a leap that sends out shockwaves with a safe gap ----------

/** Whether the player can stand in the middle of a gap, or would have to leave the arena for it. */
function isGapReachable(x: number, y: number, gapAngle: number) {
  const arena = getArena();
  const gapX = x + Math.cos(gapAngle) * GAP_REACH;
  const gapY = y + Math.sin(gapAngle) * GAP_REACH;
  return hypot(gapX - arena.x, gapY - arena.y) < arena.radius - GAP_EDGE_MARGIN;
}

/**
 * Picks a gap for a slam at the given spot, turned from an angle by about as much as asked. If
 * that is outside the arena it tries the other side, and then turns further until it is not.
 */
function pickGapAngle(x: number, y: number, fromAngle: number, turn: number) {
  const side = random() < 0.5 ? 1 : -1;
  for (let angle = turn; angle < Math.PI; angle += GAP_SEARCH_STEP) {
    for (const gapAngle of [fromAngle + side * angle, fromAngle - side * angle]) {
      if (isGapReachable(x, y, gapAngle)) {
        return gapAngle;
      }
    }
  }
  return fromAngle + Math.PI;
}

function startSlam(boss: BossEnemy, fight: BossFight) {
  fight.repeatsLeft = BELLRINGER.slamCounts[fight.phase];
  fight.state = 'slam';
  leapAtHero(boss);
}

function leapAtHero(boss: BossEnemy) {
  const { windUpSeconds, airSeconds, name } = BELLRINGER_SLAM;
  const { hero } = state;
  const target = pickTarget(windUpSeconds + airSeconds);
  const heroAngle = Math.atan2(hero.y - target.y, hero.x - target.x);
  boss.leap = {
    type: BELLRINGER_SLAM,
    phase: 'windUp',
    secondsLeft: windUpSeconds,
    totalSeconds: windUpSeconds + airSeconds,
    x: target.x,
    y: target.y,
    velocityX: 0,
    velocityY: 0,
    leapsLeft: 0,
    // near the player, but they do have to move to reach it
    gapAngle: pickGapAngle(target.x, target.y, heroAngle, randomBetween(0.5, 1.1)),
  };
  addToTally(state.enemyAttacks, name);
  sounds.crouch();
}

function updateSlam(boss: BossEnemy, fight: BossFight, deltaSeconds: number) {
  const leap = boss.leap!;
  leap.secondsLeft -= deltaSeconds;
  if (leap.phase === 'windUp') {
    if (leap.secondsLeft <= 0) {
      leap.phase = 'air';
      leap.secondsLeft = BELLRINGER_SLAM.airSeconds;
      leap.velocityX = (leap.x - boss.x) / BELLRINGER_SLAM.airSeconds;
      leap.velocityY = (leap.y - boss.y) / BELLRINGER_SLAM.airSeconds;
    }
    return;
  }
  boss.x += leap.velocityX * deltaSeconds;
  boss.y += leap.velocityY * deltaSeconds;
  if (leap.secondsLeft <= 0) {
    landSlam(boss, fight, leap.x, leap.y, leap.gapAngle ?? 0);
  }
}

function landSlam(boss: BossEnemy, fight: BossFight, x: number, y: number, gapAngle: number) {
  const { landingRadius, name } = BELLRINGER_SLAM;
  const { hero } = state;
  boss.leap = null;
  keepOnGround(boss, FOOT_RADIUS);
  state.screenShake = 12;
  sounds.slam();
  sounds.toll();
  emitRing(x, y, landingRadius, 0.25, '#fff3e0', true);
  sendShockwaves(fight, x, y, gapAngle);
  if (hypot(hero.x - x, hero.y - y) < landingRadius + 8) {
    damageHero(BELLRINGER.slamDamage * enemyDamageScale(), name, boss);
  }
  if (hasRepeatsLeft(fight)) {
    leapAtHero(boss);
  } else {
    getStuck(fight);
  }
}

/**
 * The first wave has its gap where the warning showed it, and a second one a little beside it.
 * Only the last slam of a chain sends two, so the player can take the waves one at a time.
 */
function sendShockwaves(fight: BossFight, x: number, y: number, firstGapAngle: number) {
  let gapAngle = firstGapAngle;
  const isLastSlam = fight.repeatsLeft <= 1;
  const count = isLastSlam ? BELLRINGER.lastSlamShockwaves[fight.phase] : 1;
  for (let index = 0; index < count; index++) {
    fight.shockwaves.push({
      x,
      y,
      radius: BELLRINGER_SLAM.landingRadius * 0.6,
      speed: 290,
      delaySeconds: index * 0.6,
      gapAngle,
      gapHalfWidth: BELLRINGER.shockwaveGap,
    });
    gapAngle = pickGapAngle(x, y, gapAngle, 0.6);
  }
}

// ---------- charge: a rush along a line, which a column can stop ----------

function startCharge(_boss: BossEnemy, fight: BossFight) {
  fight.repeatsLeft = BELLRINGER.chargeCounts[fight.phase];
  setBossState(fight, 'aim', 1);
  addToTally(state.enemyAttacks, 'boss charge');
  sounds.crouch();
}

function updateCharge(boss: BossEnemy, fight: BossFight, deltaSeconds: number) {
  const { map } = state;
  const charge = { speed: CHARGE_SPEED, damage: BELLRINGER.chargeDamage };
  rushAlongLine(boss, fight, charge, deltaSeconds);
  if (state.isOver) {
    return;
  }

  if (hasHitPartner(boss, fight)) {
    return;
  }
  // the holes that the Foreman drills stop him as well
  const hole = findHoles().find(({ x, y }) => hypot(x - boss.x, y - boss.y) < HOLE_RADIUS);
  if (hole) {
    Object.assign(boss, { x: hole.x, y: hole.y });
    fight.trap = hole;
    crash(fight);
    return;
  }
  const column = map.obstacles.find(
    ({ isPillar, x, y, radius }) =>
      isPillar && hypot(x - boss.x, y - boss.y) < boss.radius + radius - 6,
  );
  if (column) {
    breakColumn(column);
    crash(fight);
  } else if (clampToArena(boss, getArena().radius - FOOT_RADIUS) || fight.stateSeconds <= 0) {
    endCharge(fight);
  }
}

function crash(fight: BossFight) {
  fight.chargeAngle = null;
  setBossState(fight, 'crash', BELLRINGER.crashSeconds);
  state.screenShake = 14;
  state.bossCrashes++;
  sounds.slam();
  sounds.toll();
  showMessage('Stunned: he takes 50% more damage');
}

// ---------- bells: they fall on marked spots around the player ----------

function startBells(_boss: BossEnemy, fight: BossFight) {
  setBossState(fight, 'ring', 0.75);
  sounds.toll();
}

/** Climbs out if he fell into a hole. It falls in behind him. */
function updateCrash(_boss: BossEnemy, fight: BossFight) {
  if (fight.stateSeconds <= 0) {
    leaveTrap(fight);
    startWalking(fight);
  }
}

function updateRing(boss: BossEnemy, fight: BossFight) {
  if (fight.stateSeconds > 0) {
    return;
  }
  const count = BELLRINGER.bellCounts[fight.phase];
  for (let index = 0; index < count; index++) {
    dropBell(fight, index);
  }
  addToTally(state.enemyAttacks, 'falling bell', count);
  // the bells are still falling while he does the next thing
  startNextAttack(boss, fight);
}

/** Every other bell is aimed at the player, and the rest fall somewhere around them. */
function dropBell(fight: BossFight, index: number) {
  const { hero } = state;
  const delay = index * 0.17;
  const isAimed = index % 2 === 0;
  const target = isAimed ? pickTarget(1.1 + delay, BELL_LEAD_CHANCE) : { x: hero.x, y: hero.y };
  const spread = isAimed ? 30 : 260;
  target.x += randomBetween(-spread, spread);
  target.y += randomBetween(-spread, spread);
  clampToArena(target, getArena().radius - 20);
  fight.hazards.push({
    x: target.x,
    y: target.y,
    radius: 78,
    secondsLeft: 1.05 + delay,
    totalSeconds: 1.05,
    damage: BELLRINGER.bellDamage,
    name: 'falling bell',
    kind: 'bell',
  });
}

// ---------- orbs: rings of them, which columns stop ----------

function startOrbs(boss: BossEnemy, fight: BossFight) {
  fight.repeatsLeft = BELLRINGER.orbRingCounts[fight.phase];
  setBossState(fight, 'orbs', 0.65);
  boss.castSeconds = fight.stateSeconds;
  sounds.cast();
}

function updateOrbRings(boss: BossEnemy, fight: BossFight) {
  if (fight.stateSeconds > 0) {
    boss.castSeconds = Math.max(0.01, fight.stateSeconds);
    return;
  }
  // the first ring has an orb for the player, and the next one fills the gaps they step into
  if (fight.repeatsLeft === BELLRINGER.orbRingCounts[fight.phase]) {
    const target = pickTarget(hypot(state.hero.x - boss.x, state.hero.y - boss.y) / ORB_SPEED);
    fight.orbAngle = Math.atan2(target.y - boss.y, target.x - boss.x);
  }
  for (let index = 0; index < ORBS_PER_RING; index++) {
    const angle = fight.orbAngle + (index * TAU) / ORBS_PER_RING;
    state.orbs.push({
      x: boss.x + Math.cos(angle) * 30,
      y: boss.y + Math.sin(angle) * 30,
      velocityX: Math.cos(angle) * ORB_SPEED,
      velocityY: Math.sin(angle) * ORB_SPEED,
      secondsLeft: 5,
      damage: BELLRINGER.orbDamage * enemyDamageScale(),
      name: 'boss orb',
      shooter: boss,
    });
  }
  addToTally(state.enemyAttacks, 'boss orb', ORBS_PER_RING);
  sounds.orb();
  fight.orbAngle += TAU / ORBS_PER_RING / 2;
  if (hasRepeatsLeft(fight)) {
    fight.stateSeconds = 0.55;
    boss.castSeconds = fight.stateSeconds;
  } else {
    getStuck(fight);
  }
}

// ---------- frost: a blink to the player's side, then a freezing burst ----------

function startFrost(boss: BossEnemy, fight: BossFight) {
  const { hero } = state;
  const angle = random() * TAU;
  const target = { x: hero.x + Math.cos(angle) * 70, y: hero.y + Math.sin(angle) * 70 };
  clampToArena(target, getArena().radius - 50);
  setBossState(fight, 'blink', 0.85);
  state.telegraphs.push({
    kind: 'blink',
    enemy: boss,
    x: target.x,
    y: target.y,
    radius: 80,
    secondsLeft: 0.8,
    totalSeconds: 0.8,
  });
  sounds.blinking();
}

function updateBlink(boss: BossEnemy, fight: BossFight) {
  if (fight.stateSeconds > 0) {
    return;
  }
  setBossState(fight, 'frost', 1.1);
  state.telegraphs.push({
    kind: 'frost',
    enemy: boss,
    x: boss.x,
    y: boss.y,
    radius: 190,
    secondsLeft: FROST_SECONDS,
    totalSeconds: FROST_SECONDS,
  });
  sounds.freezing();
}

function updateFrost(_boss: BossEnemy, fight: BossFight) {
  if (fight.stateSeconds <= 0) {
    getStuck(fight);
  }
}

/** Moves the shockwaves on. Each hits the player at most once, and never inside its gap. */
function updateShockwaves(fight: BossFight, deltaSeconds: number) {
  const { hero } = state;
  for (const wave of fight.shockwaves) {
    wave.delaySeconds -= deltaSeconds;
    if (wave.delaySeconds > 0) {
      continue;
    }
    wave.radius += wave.speed * deltaSeconds;
    const dx = hero.x - wave.x;
    const dy = hero.y - wave.y;
    const isTouching = Math.abs(hypot(dx, dy) - wave.radius) < 21;
    const angleFromGap = Math.abs(angleDifference(Math.atan2(dy, dx), wave.gapAngle));
    if (isTouching && !wave.hasHit && angleFromGap > wave.gapHalfWidth) {
      const damage = BELLRINGER.shockwaveDamage * enemyDamageScale();
      wave.hasHit = damageHero(damage, 'toll wave', fight.boss);
    }
    if (state.isOver) {
      return;
    }
  }
  const maxRadius = getArena().radius * 2;
  fight.shockwaves = fight.shockwaves.filter((wave) => wave.radius < maxRadius);
}

export const BELLRINGER_BEHAVIOR: BossBehavior = {
  states: {
    walk: updateWalk,
    slam: updateSlam,
    aim: updateAim,
    charge: updateCharge,
    crash: updateCrash,
    ring: updateRing,
    orbs: updateOrbRings,
    blink: updateBlink,
    frost: updateFrost,
  },
  touchableStates: ['walk', 'call', 'ring'],
  updateSurroundings: updateShockwaves,
  startPhase: (_boss, fight) => leaveTrap(fight),
  finish: leaveTrap,
  pickHelper: () => ({ kind: random() < 0.4 ? 'runner' : 'grunt', isDrowned: true }),
};
