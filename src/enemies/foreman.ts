/**
 * What the Foreman does: he drills holes into the floor, charges, and calls down rocks. While his
 * lamp burns hardly anything hurts him. A blast of powder puts it out, and so does falling into a
 * hole.
 */
import type { BossAttackId, BossEnemy, BossFight } from '../types/index.ts';
import { sounds } from '../core/sound.ts';
import { hypot, random, randomBetween, TAU } from '../core/utils.ts';
import { FOREMAN, FOREMAN_BURST, FOREMAN_HOP } from '../data/boss.ts';
import { damageHero } from '../game/combat.ts';
import { emitParticles, emitRing, shakeScreen } from '../game/effects.ts';
import { addToTally, bossFights, enemyDamageScale, state } from '../game/state.ts';
import { showMessage } from '../ui/hud.ts';
import { callHelpers, clampToArena, getArena } from './arena.ts';
import {
  type BossAttack,
  type BossBehavior,
  endCharge,
  FOOT_RADIUS,
  getStuck,
  hasHitPartner,
  hasLivingPartner,
  hasRepeatsLeft,
  pickNextAttack,
  pickTarget,
  rushAlongLine,
  setBossState,
  startWalking,
  updateAim,
  walkTowardsHero,
} from './boss-moves.ts';
import { tunnelToBurst } from './digger.ts';
import { LAMPLIGHT_RADIUS } from './lamplight.ts';
import { fillHole, findHoles, HOLE_RADIUS, leaveTrap, openHole, shrinkGround } from './holes.ts';

const CHARGE_SPEED = 780;
const TUNNEL_SECONDS = 0.5;
const TUNNEL_SPEED = 260;
/** How far from the hole he lands. It has to be more than its radius and his feet together. */
const HOP_DISTANCE = 130;
const ROCK_RADIUS = 72;
const ROCK_WARNING_SECONDS = 1.15;
/** Seconds between the warning and the fall of the outer ring. */
const COLLAPSE_SECONDS = 3;
/** How far from the new edge a player ends up who was still on the ring. */
const HERO_MARGIN = 16;
const SECONDS_WITHOUT_CARRIER = 1.5;
const DIRT_COLOR = '#8a735c';
const LAMP_COLOR = '#ffd23f';

type ForemanAttack = 'burrow' | 'charge' | 'rocks';

/** How each attack begins. */
export const FOREMAN_ATTACKS: Record<ForemanAttack, BossAttack> = {
  burrow: startBurrow,
  charge: startCharge,
  rocks: startRocks,
};

function startNextAttack(boss: BossEnemy, fight: BossFight) {
  // the first thing he does is drill, so that there is a hole to lure him into
  const isFirst = fight.lastAttack === null;
  const attacks: BossAttackId[] = isFirst ? ['burrow'] : ['burrow', 'charge', 'rocks'];
  FOREMAN_ATTACKS[pickNextAttack(fight, attacks) as ForemanAttack](boss, fight);
}

function updateWalk(boss: BossEnemy, fight: BossFight, deltaSeconds: number) {
  walkTowardsHero(boss, fight, deltaSeconds);
  if (fight.stateSeconds <= 0) {
    startNextAttack(boss, fight);
  }
}

// ---------- burrow: out of reach under the ground, then a burst that leaves a hole ----------

function startBurrow(boss: BossEnemy, fight: BossFight) {
  fight.repeatsLeft = FOREMAN.burstCounts[fight.phase];
  digIn(boss, fight);
}

function digIn(boss: BossEnemy, fight: BossFight) {
  setBossState(fight, 'tunnel', TUNNEL_SECONDS);
  boss.isBuried = true;
  boss.burnSeconds = 0;
  emitParticles(boss.x, boss.y, DIRT_COLOR, 16);
  sounds.dig();
}

function updateTunnel(boss: BossEnemy, fight: BossFight, deltaSeconds: number) {
  const { hero } = state;
  const distance = hypot(hero.x - boss.x, hero.y - boss.y) || 1;
  const step = Math.min(distance, TUNNEL_SPEED * deltaSeconds);
  boss.x += ((hero.x - boss.x) / distance) * step;
  boss.y += ((hero.y - boss.y) / distance) * step;
  clampToArena(boss, getArena().radius - FOOT_RADIUS);
  if (fight.stateSeconds <= 0) {
    aimBurst(boss, fight);
  }
}

function aimBurst(boss: BossEnemy, fight: BossFight) {
  const { windUpSeconds, name } = FOREMAN_BURST;
  setBossState(fight, 'burst', windUpSeconds);
  boss.leap = {
    ...pickTarget(windUpSeconds),
    type: FOREMAN_BURST,
    phase: 'windUp',
    secondsLeft: windUpSeconds,
    totalSeconds: windUpSeconds,
    velocityX: 0,
    velocityY: 0,
    leapsLeft: 0,
  };
  addToTally(state.enemyAttacks, name);
  sounds.crouch();
}

function updateBurst(boss: BossEnemy, fight: BossFight, deltaSeconds: number) {
  const leap = boss.leap!;
  if (leap.phase === 'windUp') {
    tunnelToBurst(boss, leap, deltaSeconds);
  }
  leap.secondsLeft -= deltaSeconds;
  if (leap.phase === 'air') {
    boss.x += leap.velocityX * deltaSeconds;
    boss.y += leap.velocityY * deltaSeconds;
  }
  if (leap.secondsLeft > 0) {
    return;
  }
  if (leap.phase === 'windUp') {
    burstOut(boss);
  } else {
    landHop(boss, fight);
  }
}

/** Hits everyone at the marked spot, leaves a hole there, and jumps clear of it. */
function burstOut(boss: BossEnemy) {
  const { landingRadius, name } = FOREMAN_BURST;
  const { hero } = state;
  const { x, y } = boss;
  boss.isBuried = false;
  state.screenShake = 12;
  sounds.burst();
  sounds.slam();
  emitParticles(x, y, DIRT_COLOR, 24);
  emitRing(x, y, landingRadius, 0.25, '#fff3e0', true);
  if (hypot(hero.x - x, hero.y - y) < landingRadius + 8) {
    damageHero(FOREMAN.burstDamage * enemyDamageScale(), name, boss);
  }
  openHole({ x, y });

  const landing = pickLanding(x, y);
  boss.leap = {
    ...landing,
    type: FOREMAN_HOP,
    phase: 'air',
    secondsLeft: FOREMAN_HOP.airSeconds,
    totalSeconds: FOREMAN_HOP.airSeconds,
    velocityX: (landing.x - x) / FOREMAN_HOP.airSeconds,
    velocityY: (landing.y - y) / FOREMAN_HOP.airSeconds,
    leapsLeft: 0,
  };
}

/** A spot beside a new hole, towards the middle of the arena, that is not in another hole. */
function pickLanding(x: number, y: number) {
  const arena = getArena();
  const inwards = Math.atan2(arena.y - y, arena.x - x);
  const otherHoles = findHoles().filter((hole) => hypot(hole.x - x, hole.y - y) > HOLE_RADIUS);
  for (const turn of [0, 0.8, -0.8, 1.6, -1.6]) {
    const landing = {
      x: x + Math.cos(inwards + turn) * HOP_DISTANCE,
      y: y + Math.sin(inwards + turn) * HOP_DISTANCE,
    };
    const isFree = otherHoles.every(
      (hole) => hypot(hole.x - landing.x, hole.y - landing.y) > HOLE_RADIUS + FOOT_RADIUS,
    );
    if (isFree) {
      return landing;
    }
  }
  return { x: arena.x, y: arena.y };
}

function landHop(boss: BossEnemy, fight: BossFight) {
  boss.leap = null;
  if (hasRepeatsLeft(fight)) {
    digIn(boss, fight);
  } else {
    getStuck(fight);
  }
}

// ---------- charge: a rush along a line, which a hole can stop ----------

function startCharge(_boss: BossEnemy, fight: BossFight) {
  fight.repeatsLeft = FOREMAN.chargeCounts[fight.phase];
  setBossState(fight, 'aim', 1);
  addToTally(state.enemyAttacks, 'boss charge');
  sounds.crouch();
}

function updateCharge(boss: BossEnemy, fight: BossFight, deltaSeconds: number) {
  const charge = { speed: CHARGE_SPEED, damage: FOREMAN.chargeDamage };
  rushAlongLine(boss, fight, charge, deltaSeconds);
  if (state.isOver) {
    return;
  }
  if (hasHitPartner(boss, fight)) {
    return;
  }
  const hole = findHoles().find(({ x, y }) => hypot(x - boss.x, y - boss.y) < HOLE_RADIUS);
  if (hole) {
    boss.x = hole.x;
    boss.y = hole.y;
    fight.trap = hole;
    fall(boss, fight);
  } else if (clampToArena(boss, getArena().radius - FOOT_RADIUS) || fight.stateSeconds <= 0) {
    endCharge(fight);
  }
}

/** He is stuck in his own hole, and his lamp goes out. */
function fall(boss: BossEnemy, fight: BossFight) {
  fight.chargeAngle = null;
  setBossState(fight, 'crash', FOREMAN.crashSeconds);
  putOutLamp(boss, fight, FOREMAN.lampOffAfterFall);
  state.screenShake = 14;
  state.bossCrashes++;
  emitParticles(boss.x, boss.y, DIRT_COLOR, 20);
  sounds.slam();
  showMessage('He fell in! Hit him now');
}

function updateCrash(_boss: BossEnemy, fight: BossFight) {
  if (fight.stateSeconds <= 0) {
    leaveTrap(fight);
    startWalking(fight);
  }
}

// ---------- rocks: they fall on marked spots all over the arena ----------

function startRocks(_boss: BossEnemy, fight: BossFight) {
  setBossState(fight, 'rocks', 0.7);
  shakeScreen(8);
  sounds.gate();
}

function updateRocks(boss: BossEnemy, fight: BossFight) {
  if (fight.stateSeconds > 0) {
    return;
  }
  const count = FOREMAN.rockCounts[fight.phase];
  for (let index = 0; index < count; index++) {
    dropRock(fight, index);
  }
  addToTally(state.enemyAttacks, 'falling rock', count);
  // the rocks are still falling while he does the next thing
  startNextAttack(boss, fight);
}

/** Every other rock is aimed at the player, and the rest fall anywhere. */
function dropRock(fight: BossFight, index: number) {
  const arena = getArena();
  const delay = index * 0.18;
  let target = pickTarget(ROCK_WARNING_SECONDS + delay, 0.8);
  if (index % 2 === 1) {
    const angle = random() * TAU;
    const distance = Math.sqrt(random()) * (arena.radius - 40);
    target = { x: arena.x + Math.cos(angle) * distance, y: arena.y + Math.sin(angle) * distance };
  }
  target.x += randomBetween(-30, 30);
  target.y += randomBetween(-30, 30);
  clampToArena(target, arena.radius - 20);
  fight.hazards.push({
    ...target,
    radius: ROCK_RADIUS,
    secondsLeft: ROCK_WARNING_SECONDS + delay,
    totalSeconds: ROCK_WARNING_SECONDS,
    damage: FOREMAN.rockDamage,
    name: 'falling rock',
    kind: 'rock',
  });
}

// ---------- his lamp ----------

function putOutLamp(boss: BossEnemy, fight: BossFight, seconds: number) {
  fight.lampOffSeconds = Math.max(fight.lampOffSeconds ?? 0, seconds);
  emitRing(boss.x, boss.y, 150, 0.35, LAMP_COLOR);
  emitParticles(boss.x, boss.y, LAMP_COLOR, 12);
  sounds.shieldBreak();
}

/** Powder that goes off anywhere in the light of his lamp puts it out. */
export function shakeLamp(x: number, y: number) {
  const fight = bossFights().find(({ lampOffSeconds }) => lampOffSeconds !== null);
  const boss = fight?.boss;
  if (!boss || boss.isBuried || fight.isWon) {
    return;
  }
  if (hypot(boss.x - x, boss.y - y) < LAMPLIGHT_RADIUS) {
    if (!fight.lampOffSeconds) {
      showMessage('His lamp is out! Hit him now');
    }
    putOutLamp(boss, fight, FOREMAN.lampOffAfterBlast);
  }
}

/** The side of the arena from which the way to the player leads past him. */
function angleBehindBoss(boss: BossEnemy) {
  const arena = getArena();
  const { hero } = state;
  const angle = Math.atan2(boss.y - hero.y, boss.x - hero.x);
  const behindX = boss.x + Math.cos(angle) * arena.radius;
  const behindY = boss.y + Math.sin(angle) * arena.radius;
  return Math.atan2(behindY - arena.y, behindX - arena.x);
}

/**
 * As long as his lamp burns, the player always gets another chance to put it out. The carriers are
 * clad in iron: however strong the player is, they live to leap, and all that matters is where.
 */
function sendCarrier(fight: BossFight, deltaSeconds: number) {
  const hasCarrier = state.enemies.some(({ kind, isDead }) => kind === 'powderCarrier' && !isDead);
  if (hasCarrier) {
    fight.carrierCooldown = SECONDS_WITHOUT_CARRIER;
    return;
  }
  fight.carrierCooldown -= deltaSeconds;
  if (fight.carrierCooldown <= 0) {
    fight.carrierCooldown = SECONDS_WITHOUT_CARRIER;
    const pickCarrier = () => ({ kind: 'powderCarrier' as const, isIronclad: true });
    callHelpers(1, pickCarrier, angleBehindBoss(fight.boss!));
  }
}

function updateLamp(fight: BossFight, deltaSeconds: number) {
  if (!fight.boss) {
    return;
  }
  if (!fight.lampOffSeconds) {
    sendCarrier(fight, deltaSeconds);
    return;
  }
  fight.lampOffSeconds = Math.max(0, fight.lampOffSeconds - deltaSeconds);
  if (fight.lampOffSeconds === 0) {
    emitRing(fight.boss.x, fight.boss.y, 185, 0.4, LAMP_COLOR);
    sounds.cast();
  }
}

// ---------- the floor ----------

/** The outer ring is about to fall. He and everything he aims at already keep off it. */
function startPhase(_boss: BossEnemy, fight: BossFight) {
  leaveTrap(fight);
  if (fight.partner) {
    return; // two bosses need all the room there is
  }
  const arena = getArena();
  if (fight.collapse) {
    collapseFloor(fight); // the ring before this one has to go first
  }
  fight.collapse = {
    secondsLeft: COLLAPSE_SECONDS,
    totalSeconds: COLLAPSE_SECONDS,
    radius: arena.radius,
  };
  arena.radius = FOREMAN.arenaRadii[fight.phase];
}

function updateCollapse(fight: BossFight, deltaSeconds: number) {
  const { collapse, boss } = fight;
  if (!collapse) {
    return;
  }
  collapse.secondsLeft -= deltaSeconds;
  shakeScreen(2);
  if (boss) {
    moveInwards(boss, deltaSeconds);
  }
  if (collapse.secondsLeft <= 0) {
    collapseFloor(fight);
  }
}

function moveInwards(boss: BossEnemy, deltaSeconds: number) {
  const arena = getArena();
  const distance = hypot(boss.x - arena.x, boss.y - arena.y);
  if (distance > arena.radius - FOOT_RADIUS) {
    clampToArena(boss, distance - 220 * deltaSeconds);
  }
}

/** The ring falls, and hurts a player who is still on it as they scramble back. */
function collapseFloor(fight: BossFight) {
  const { hero } = state;
  const { radius } = fight.collapse!;
  fight.collapse = null;
  shrinkGround(radius);
  state.screenShake = 14;
  sounds.blast();
  // not to the nearest ground: near the entrance, that would be the path outside the arena
  if (clampToArena(hero, getArena().radius - HERO_MARGIN)) {
    damageHero(FOREMAN.collapseDamage * enemyDamageScale(), 'falling floor');
  }
}

export const FOREMAN_BEHAVIOR: BossBehavior = {
  states: {
    walk: updateWalk,
    tunnel: updateTunnel,
    burst: updateBurst,
    aim: updateAim,
    charge: updateCharge,
    crash: updateCrash,
    rocks: updateRocks,
  },
  touchableStates: ['walk', 'call', 'rocks'],
  updateSurroundings: (fight, deltaSeconds) => {
    updateLamp(fight, deltaSeconds);
    updateCollapse(fight, deltaSeconds);
  },
  startPhase,
  finish: (fight) => {
    fight.collapse = null;
    leaveTrap(fight);
    if (!hasLivingPartner(fight)) {
      // the way out is in the middle of the arena, so nothing may lie in front of it
      findHoles().forEach(fillHole);
    }
  },
  pickHelper: () => {
    const roll = random();
    if (roll < 0.12) {
      return { kind: 'digger' };
    }
    return { kind: roll < 0.4 ? 'runner' : 'grunt' };
  },
};
