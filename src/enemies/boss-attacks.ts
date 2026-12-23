/**
 * What the boss does. He is always in one state, and each state has a function here that runs
 * every tick while he is in it. Walking ends by starting an attack; attacks end by leaving him
 * stuck for a moment, which is the player's opening.
 */
import type { BossAttackId, BossEnemy, BossFight, BossState } from '../types/index.ts';
import { sounds } from '../core/sound.ts';
import { angleDifference, hypot, random, randomBetween, TAU } from '../core/utils.ts';
import { BOSS, BOSS_SLAM } from '../data/boss.ts';
import { damageHero } from '../game/combat.ts';
import { emitRing, shakeScreen } from '../game/effects.ts';
import { addToTally, enemyDamageScale, hasRouteEffect, state } from '../game/state.ts';
import { showMessage } from '../ui/hud.ts';
import { directionToHero, keepOnGround } from '../world/paths.ts';
import { breakColumn, clampToArena, getArena } from './arena.ts';

type StateUpdate = (boss: BossEnemy, fight: BossFight, deltaSeconds: number) => void;

/** His feet need this much room at the edge and around columns. */
const FOOT_RADIUS = 34;
const CHARGE_SPEED = 900;
/** The line he will charge along stops following the player this long before he goes. */
const CHARGE_LOCK_SECONDS = 0.35;
const FROST_SECONDS = 1.05;
/** A gap counts as safe if its middle, this far from the slam, is well inside the arena. */
const GAP_REACH = 230;
const GAP_EDGE_MARGIN = 45;
const GAP_SEARCH_STEP = 0.2;
const ORBS_PER_RING = 16;
const ORB_SPEED = 210;
/** How often a bell that is aimed falls where the player is heading, and not where they are. */
const BELL_LEAD_CHANCE = 0.8;

function setBossState(fight: BossFight, newState: BossState, seconds: number) {
  fight.state = newState;
  fight.stateSeconds = seconds;
}

/** Leaves him stuck where he is, open to attack. */
function getStuck(fight: BossFight) {
  setBossState(fight, 'stuck', BOSS.stuckSeconds[fight.phase]);
}

/** Lets him walk after the player until his next attack. */
export function startWalking(fight: BossFight) {
  setBossState(fight, 'walk', BOSS.walkSeconds[fight.phase]);
}

/** Counts the repeat that just ended, and returns whether another should follow. */
function hasRepeatsLeft(fight: BossFight) {
  fight.repeatsLeft--;
  return fight.repeatsLeft > 0;
}

/** Where to aim: at the player, or by the given chance at where they are heading. */
function pickTarget(leadSeconds: number, leadChance = 0.5) {
  const { hero } = state;
  const lookAhead = random() < leadChance ? leadSeconds * randomBetween(0.7, 1) : 0;
  const target = {
    x: hero.x + hero.velocityX * lookAhead,
    y: hero.y + hero.velocityY * lookAhead,
  };
  clampToArena(target, getArena().radius - 60);
  return target;
}

// ---------- walking and choosing an attack ----------

function updateWalk(boss: BossEnemy, fight: BossFight, deltaSeconds: number) {
  walkTowardsHero(boss, fight, deltaSeconds);
  if (fight.stateSeconds <= 0) {
    startNextAttack(boss, fight);
  }
}

function walkTowardsHero(boss: BossEnemy, fight: BossFight, deltaSeconds: number) {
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
  const speed = BOSS.speed * phaseFactor * slowFactor * curseFactor;
  boss.x += directionX * speed * deltaSeconds;
  boss.y += directionY * speed * deltaSeconds;
  boss.walkCycle += deltaSeconds * speed * 0.05;
  keepOnGround(boss, FOOT_RADIUS);
  clampToArena(boss, getArena().radius - 30);
}

/** Every attack comes once before any comes again, and never the same one twice in a row. */
function refillAttackBag(fight: BossFight) {
  fight.attackBag = ['slam', 'charge', 'bells', 'orbs'];
  if (fight.phase > 0) {
    fight.attackBag.push('frost');
  }
  fight.attackBag.sort(() => random() - 0.5);
  if (fight.attackBag.at(-1) === fight.lastAttack) {
    fight.attackBag.reverse();
  }
}

function startNextAttack(boss: BossEnemy, fight: BossFight) {
  if (fight.attackBag.length === 0) {
    refillAttackBag(fight);
  }
  const attack = fight.attackBag.pop()!;
  fight.lastAttack = attack;
  BOSS_ATTACKS[attack](boss, fight);
}

/** How each attack begins. */
export const BOSS_ATTACKS: Record<BossAttackId, (boss: BossEnemy, fight: BossFight) => void> = {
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
  fight.repeatsLeft = BOSS.slamCounts[fight.phase];
  fight.state = 'slam';
  leapAtHero(boss);
}

function leapAtHero(boss: BossEnemy) {
  const { windUpSeconds, airSeconds, name } = BOSS_SLAM;
  const { hero } = state;
  const target = pickTarget(windUpSeconds + airSeconds);
  const heroAngle = Math.atan2(hero.y - target.y, hero.x - target.x);
  boss.leap = {
    type: BOSS_SLAM,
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
      leap.secondsLeft = BOSS_SLAM.airSeconds;
      leap.velocityX = (leap.x - boss.x) / BOSS_SLAM.airSeconds;
      leap.velocityY = (leap.y - boss.y) / BOSS_SLAM.airSeconds;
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
  const { landingRadius, name } = BOSS_SLAM;
  const { hero } = state;
  boss.leap = null;
  keepOnGround(boss, FOOT_RADIUS);
  state.screenShake = 12;
  sounds.slam();
  sounds.toll();
  emitRing(x, y, landingRadius, 0.25, '#fff3e0', true);
  sendShockwaves(fight, x, y, gapAngle);
  if (hypot(hero.x - x, hero.y - y) < landingRadius + 8) {
    damageHero(BOSS.slamDamage * enemyDamageScale(), name, boss);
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
  const count = isLastSlam ? BOSS.lastSlamShockwaves[fight.phase] : 1;
  for (let index = 0; index < count; index++) {
    fight.shockwaves.push({
      x,
      y,
      radius: BOSS_SLAM.landingRadius * 0.6,
      speed: 290,
      delaySeconds: index * 0.6,
      gapAngle,
      gapHalfWidth: BOSS.shockwaveGap,
    });
    gapAngle = pickGapAngle(x, y, gapAngle, 0.6);
  }
}

// ---------- charge: a rush along a line, which a column can stop ----------

function startCharge(_boss: BossEnemy, fight: BossFight) {
  fight.repeatsLeft = BOSS.chargeCounts[fight.phase];
  setBossState(fight, 'aim', 1);
  addToTally(state.enemyAttacks, 'boss charge');
  sounds.crouch();
}

/** The line follows the player at first, and then holds still just before he goes. */
function updateAim(boss: BossEnemy, fight: BossFight) {
  if (fight.stateSeconds > CHARGE_LOCK_SECONDS || fight.chargeAngle === null) {
    fight.chargeAngle = Math.atan2(state.hero.y - boss.y, state.hero.x - boss.x);
  }
  if (fight.stateSeconds <= 0) {
    setBossState(fight, 'charge', 2);
    fight.hasChargeHit = false;
    sounds.dash();
  }
}

function updateCharge(boss: BossEnemy, fight: BossFight, deltaSeconds: number) {
  const { hero, map } = state;
  const angle = fight.chargeAngle ?? 0;
  boss.x += Math.cos(angle) * CHARGE_SPEED * deltaSeconds;
  boss.y += Math.sin(angle) * CHARGE_SPEED * deltaSeconds;
  shakeScreen(3);
  const isTouchingHero = hypot(hero.x - boss.x, hero.y - boss.y) < boss.radius + 16;
  if (isTouchingHero && !fight.hasChargeHit) {
    fight.hasChargeHit = damageHero(BOSS.chargeDamage * enemyDamageScale(), 'boss charge', boss);
  }
  if (state.isOver) {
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
  setBossState(fight, 'crash', BOSS.crashSeconds);
  state.screenShake = 14;
  state.bossCrashes++;
  sounds.slam();
  sounds.toll();
  showMessage('Stunned: he takes 50% more damage');
}

function endCharge(fight: BossFight) {
  fight.chargeAngle = null;
  state.screenShake = 8;
  sounds.slam();
  if (hasRepeatsLeft(fight)) {
    setBossState(fight, 'aim', 0.8);
  } else {
    getStuck(fight);
  }
}

// ---------- bells: they fall on marked spots around the player ----------

function startBells(_boss: BossEnemy, fight: BossFight) {
  setBossState(fight, 'ring', 0.75);
  sounds.toll();
}

function updateRing(boss: BossEnemy, fight: BossFight) {
  if (fight.stateSeconds > 0) {
    return;
  }
  const count = BOSS.bellCounts[fight.phase];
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
    damage: BOSS.bellDamage,
    name: 'falling bell',
    isBell: true,
  });
}

// ---------- orbs: rings of them, which columns stop ----------

function startOrbs(boss: BossEnemy, fight: BossFight) {
  fight.repeatsLeft = BOSS.orbRingCounts[fight.phase];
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
  if (fight.repeatsLeft === BOSS.orbRingCounts[fight.phase]) {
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
      damage: BOSS.orbDamage * enemyDamageScale(),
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

// ---------- running the current state ----------

/** The states that do something. In the others he only waits until he can walk again. */
const STATE_UPDATES: Partial<Record<BossState, StateUpdate>> = {
  walk: updateWalk,
  slam: updateSlam,
  aim: updateAim,
  charge: updateCharge,
  ring: updateRing,
  orbs: updateOrbRings,
  blink: updateBlink,
  frost: updateFrost,
};

/** Carries on with whatever he is doing. */
export function updateBossState(boss: BossEnemy, fight: BossFight, deltaSeconds: number) {
  const update = STATE_UPDATES[fight.state];
  if (update) {
    update(boss, fight, deltaSeconds);
  } else if (fight.stateSeconds <= 0) {
    startWalking(fight);
  }
}

/** Moves the shockwaves on. Each hits the player at most once, and never inside its gap. */
export function updateShockwaves(fight: BossFight, deltaSeconds: number) {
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
      const damage = BOSS.shockwaveDamage * enemyDamageScale();
      wave.hasHit = damageHero(damage, 'toll wave', fight.boss);
    }
    if (state.isOver) {
      return;
    }
  }
  const maxRadius = getArena().radius * 2;
  fight.shockwaves = fight.shockwaves.filter((wave) => wave.radius < maxRadius);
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
    shakeScreen(hazard.isBell ? 3 : 12);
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
