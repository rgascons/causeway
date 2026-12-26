/**
 * The second train. It catches up on the far track once in a wave and docks: some of its monsters
 * leap across, others guard it, and planks connect both trains. As long as it stays, its cannon
 * shells the player. Whoever crosses over can blow that up, and gains a level. Then it leaves,
 * and everyone had better be back on their own train.
 */
import type { Capsule, Jumper, Position, RivalCrew, RivalTrain, Ride } from '../types/index.ts';
import { sounds } from '../core/sound.ts';
import { clamp, hypot, randomBetween } from '../core/utils.ts';
import { damageHero, explode } from '../game/combat.ts';
import { emitParticles, emitRing, shakeScreen } from '../game/effects.ts';
import { gainLevel } from '../game/levels.ts';
import { enemyDamageScale, enemyHealthScale, state } from '../game/state.ts';
import { logEvent } from '../save/log.ts';
import { showMessage } from '../ui/hud.ts';
import { layGrid } from './map.ts';
import { keepOnGround, updatePathfinding } from './paths.ts';
import { clampToTrain, trainRear } from './train.ts';

/** The middle of its wagons, and half their width. */
export const RIVAL_X = -375;
export const RIVAL_HALF_WIDTH = 115;
export const RIVAL_HALF_LENGTH = 520;
/** Where the planks are, and half their width. */
const PLANKS = [-330, 0, 330];
export const PLANK_HALF_WIDTH = 46;
/** Left of this, everyone is on the second train or on their way there. */
export const BETWEEN_TRAINS = -210;
const EDGE_OF_OWN_TRAIN = -115;

/** How far behind the train it appears, and disappears again. */
const FAR_BEHIND = 1900;
const ARRIVAL_SECONDS = 2.6;
const DOCKED_SECONDS = 28;
/** It announces that it leaves this long before it does. */
export const WARNING_SECONDS = 4;
const DEPARTURE_SECONDS = 2.6;
/** It does not stay much longer without its cannon. */
const SECONDS_WITHOUT_CANNON = 10;

const SECONDS_BETWEEN_JUMPS = 0.9;
const JUMP_SECONDS = 0.85;
/** They land this far around the player, at most. */
const LANDING_SPREAD_X = 70;
const LANDING_SPREAD_Y = 170;
const MAX_LANDING_X = 110;
const LANDING_RADIUS = 72;
const PACK_LANDING_RADIUS = 95;
const LANDING_DAMAGE = 9;

export const CANNON_OFFSET: Position = { x: RIVAL_X - 25, y: -260 };
export const CANNON_REACH = 92;
export const CANNON_CHARGE_SECONDS = 2.2;
const CANNON_RADIUS = 32;
const SALVO_INTERVAL = 2.4;
const SHELLS_PER_SALVO = 3;
const SHELL_SECONDS = 1.25;
const SHELL_RADIUS = 80;
const SHELL_DAMAGE = 12;
/** Monsters are hit as well, before the health scale. */
const SHELL_MONSTER_DAMAGE = 20;
const CANNON_BLAST_RADIUS = 260;
const CANNON_BLAST_DAMAGE = 60;
const LEFT_BEHIND_DAMAGE = 8;
const BLAST_COLOR = '#ff8a2e';

/** Its deck and all planks. They are only part of the map while it is docked. */
const DECK: Capsule[] = [-45, 45].map((offset) => ({
  startX: RIVAL_X + offset,
  startY: -RIVAL_HALF_LENGTH + 70,
  endX: RIVAL_X + offset,
  endY: RIVAL_HALF_LENGTH - 70,
  radius: 70,
}));
const PLANK_GROUND: Capsule[] = PLANKS.map((y) => ({
  startX: RIVAL_X + 60,
  startY: y,
  endX: -100,
  endY: y,
  radius: PLANK_HALF_WIDTH,
}));
export const RIVAL_GROUND: Capsule[] = [...DECK, ...PLANK_GROUND];

export function startRival(ride: Ride, crews: RivalCrew[]) {
  crews.forEach((crew, index) => {
    // spread over the whole length of its wagons
    crew.y = ((index + 0.5) / crews.length - 0.5) * (RIVAL_HALF_LENGTH * 2 - 160);
  });
  ride.hasRivalCome = true;
  ride.rival = {
    phase: 'arriving',
    secondsLeft: ARRIVAL_SECONDS,
    y: FAR_BEHIND,
    crews,
    jumpCooldown: 0,
    hasCannon: true,
    planks: PLANKS.filter((y) => y < trainRear(ride) - PLANK_HALF_WIDTH),
    cannonCooldown: SALVO_INTERVAL,
    chargeSeconds: 0,
    shells: [],
  };
  sounds.whistle();
  showMessage('Another train!');
}

/** Whether both trains are connected, so that anyone can walk across. */
export function isDocked(rival: RivalTrain | null) {
  return rival !== null && (rival.phase === 'docked' || rival.phase === 'warning');
}

/** Moves the second train, and everything that flies between both. */
export function updateRival(ride: Ride, deltaSeconds: number) {
  updateJumpers(ride, deltaSeconds);
  const { rival } = ride;
  if (!rival || state.isOver) {
    return;
  }
  updateShells(rival, deltaSeconds);
  if (state.isOver) {
    return;
  }
  rival.secondsLeft -= deltaSeconds;
  switch (rival.phase) {
    case 'arriving':
      rival.y = FAR_BEHIND * Math.max(0, rival.secondsLeft / ARRIVAL_SECONDS) ** 2;
      if (rival.secondsLeft <= 0) {
        dock(rival);
      }
      break;
    case 'docked':
      sendNextCrew(ride, rival, deltaSeconds);
      updateCannon(rival, deltaSeconds);
      if (rival.secondsLeft <= 0) {
        rival.phase = 'warning';
        rival.secondsLeft = WARNING_SECONDS;
        sounds.whistle();
        showMessage('It is leaving!');
      }
      break;
    case 'warning':
      updateCannon(rival, deltaSeconds);
      if (rival.secondsLeft <= 0) {
        undock(rival, LEFT_BEHIND_DAMAGE);
      }
      break;
    case 'leaving':
      rival.y = FAR_BEHIND * (1 - Math.max(0, rival.secondsLeft / DEPARTURE_SECONDS)) ** 2;
      if (rival.secondsLeft <= 0) {
        ride.rival = null;
      }
      break;
  }
}

// ---------- docking ----------

/** Drops the planks. Those who guard the train come to life, and the rest get ready to leap. */
function dock(rival: RivalTrain) {
  rival.phase = 'docked';
  rival.secondsLeft = DOCKED_SECONDS;
  rival.y = 0;
  const { map } = state;
  const planks = PLANK_GROUND.filter(({ startY }) => rival.planks.includes(startY));
  map.ground.push(...DECK, ...planks);
  map.obstacles.push({ ...CANNON_OFFSET, radius: CANNON_RADIUS, kind: 'cannon' });
  layGrid(map);
  updatePathfinding();
  for (const { y, isGuard, appear } of rival.crews) {
    if (isGuard) {
      appear(RIVAL_X, y);
    }
  }
  rival.crews = rival.crews.filter(({ isGuard }) => !isGuard);
  for (const y of rival.planks) {
    emitParticles(-210, y, '#c98a55', 8);
  }
  sounds.gate();
  shakeScreen(5);
}

/**
 * Pulls the planks away. Elites and the player leap back at the last moment, which can hurt the
 * player. Ordinary monsters are carried off.
 */
function undock(rival: RivalTrain, damage: number) {
  logEvent('secondTrain', {
    hasCannon: rival.hasCannon,
    wasAboard: state.hero.x < BETWEEN_TRAINS,
    cannonHits: state.hitsTaken.cannon ?? 0,
  });
  rival.phase = 'leaving';
  rival.secondsLeft = DEPARTURE_SECONDS;
  const { map, hero, enemies, drops } = state;
  map.ground = map.ground.filter((capsule) => !RIVAL_GROUND.includes(capsule));
  removeCannon();
  layGrid(map);

  for (const enemy of enemies) {
    if (enemy.x < BETWEEN_TRAINS && !enemy.elite) {
      enemy.isDead = true;
    } else {
      leapBack(enemy);
    }
  }
  state.enemies = enemies.filter(({ isDead }) => !isDead);
  for (const drop of drops) {
    drop.lastGround = undefined;
    drop.isPulled ||= drop.x < BETWEEN_TRAINS;
  }
  const wasLeftBehind = leapBack(hero);
  if (wasLeftBehind && damage > 0) {
    damageHero(damage * enemyDamageScale(), 'left behind');
  }
  updatePathfinding();
  sounds.gate();
}

/** Brings someone back to the edge of the player's own train. Returns whether they had to leap. */
function leapBack(body: Position & { lastGround?: Capsule }) {
  body.lastGround = undefined; // it may have been a plank
  if (body.x >= EDGE_OF_OWN_TRAIN) {
    return false;
  }
  const wasAway = body.x < BETWEEN_TRAINS;
  body.x = EDGE_OF_OWN_TRAIN;
  keepOnGround(body, 20);
  if (wasAway) {
    emitRing(body.x, body.y, 60, 0.3, '#fff3e0');
  }
  return wasAway;
}

/** Sends it away at once, because the wave is over. */
export function dismissRival({ rival }: Ride) {
  if (rival && isDocked(rival)) {
    rival.shells = [];
    undock(rival, 0);
  }
}

// ---------- its monsters ----------

function sendNextCrew(ride: Ride, rival: RivalTrain, deltaSeconds: number) {
  rival.jumpCooldown -= deltaSeconds;
  if (rival.jumpCooldown > 0 || rival.crews.length === 0) {
    return;
  }
  rival.jumpCooldown = SECONDS_BETWEEN_JUMPS;
  const crew = rival.crews.shift()!;
  const { hero } = state;
  const x = hero.x + randomBetween(-LANDING_SPREAD_X, LANDING_SPREAD_X);
  const y = hero.y + randomBetween(-LANDING_SPREAD_Y, LANDING_SPREAD_Y);
  ride.jumpers.push({
    crew,
    fromX: RIVAL_X,
    fromY: crew.y,
    x: clamp(x, -MAX_LANDING_X, MAX_LANDING_X),
    y: clampToTrain(y, 90),
    radius: crew.isPack ? PACK_LANDING_RADIUS : LANDING_RADIUS,
    secondsLeft: JUMP_SECONDS,
    totalSeconds: JUMP_SECONDS,
  });
  sounds.crouch();
}

function updateJumpers(ride: Ride, deltaSeconds: number) {
  for (const jumper of ride.jumpers) {
    jumper.secondsLeft -= deltaSeconds;
    if (jumper.secondsLeft <= 0) {
      land(jumper);
    }
    if (state.isOver) {
      return;
    }
  }
  ride.jumpers = ride.jumpers.filter(({ secondsLeft }) => secondsLeft > 0);
}

function land({ crew, x, y, radius }: Jumper) {
  const { hero } = state;
  emitRing(x, y, radius, 0.25, '#fff3e0', true);
  sounds.slam();
  shakeScreen(3);
  crew.appear(x, y);
  if (hypot(hero.x - x, hero.y - y) < radius + 8) {
    damageHero(LANDING_DAMAGE * enemyDamageScale(), 'boarding leap');
  }
}

// ---------- its cannon ----------

/** Fires at the player, unless they are aboard: then it cannot reach them, but they can reach it. */
function updateCannon(rival: RivalTrain, deltaSeconds: number) {
  if (!rival.hasCannon) {
    return;
  }
  const { hero } = state;
  const isInReach = hypot(hero.x - CANNON_OFFSET.x, hero.y - CANNON_OFFSET.y) < CANNON_REACH;
  rival.chargeSeconds = isInReach
    ? rival.chargeSeconds + deltaSeconds
    : Math.max(0, rival.chargeSeconds - deltaSeconds);
  if (rival.chargeSeconds >= CANNON_CHARGE_SECONDS) {
    blowUpCannon(rival);
    return;
  }
  rival.cannonCooldown -= deltaSeconds;
  if (rival.cannonCooldown <= 0 && hero.x > BETWEEN_TRAINS) {
    rival.cannonCooldown = SALVO_INTERVAL;
    fireSalvo(rival);
  }
}

/** One shell at where the player is heading, and the others around them. */
function fireSalvo(rival: RivalTrain) {
  const { hero } = state;
  for (let index = 0; index < SHELLS_PER_SALVO; index++) {
    const isAimed = index === 0;
    const x = hero.x + (isAimed ? hero.velocityX * 0.7 : randomBetween(-130, 130));
    const y = hero.y + (isAimed ? hero.velocityY * 0.7 : randomBetween(-230, 230));
    const totalSeconds = SHELL_SECONDS + index * 0.18;
    rival.shells.push({
      x: clamp(x, -130, 130),
      y: clampToTrain(y, 60),
      secondsLeft: totalSeconds,
      totalSeconds,
      radius: SHELL_RADIUS,
    });
  }
  emitParticles(CANNON_OFFSET.x + 40, CANNON_OFFSET.y, '#d9d2c4', 10);
  sounds.cannon();
}

function updateShells(rival: RivalTrain, deltaSeconds: number) {
  const { hero } = state;
  for (const shell of rival.shells) {
    shell.secondsLeft -= deltaSeconds;
    if (shell.secondsLeft > 0) {
      continue;
    }
    const { x, y, radius } = shell;
    explode(x, y, radius, SHELL_MONSTER_DAMAGE * enemyHealthScale(), BLAST_COLOR, {
      isRaw: true,
      ignoresBonuses: true,
      source: 'cannon',
    });
    emitParticles(x, y, BLAST_COLOR, 8);
    sounds.blast();
    shakeScreen(4);
    if (hypot(hero.x - x, hero.y - y) < radius + 8) {
      damageHero(SHELL_DAMAGE * enemyDamageScale(), 'cannon');
    }
    if (state.isOver) {
      return;
    }
  }
  rival.shells = rival.shells.filter(({ secondsLeft }) => secondsLeft > 0);
}

/** The reward for crossing over: no more shells, a blast for everyone around, and a level. */
function blowUpCannon(rival: RivalTrain) {
  const { x, y } = CANNON_OFFSET;
  rival.hasCannon = false;
  rival.shells = [];
  if (rival.phase === 'docked') {
    rival.secondsLeft = Math.min(rival.secondsLeft, SECONDS_WITHOUT_CANNON);
  }
  removeCannon();
  layGrid(state.map);
  updatePathfinding();
  explode(x, y, CANNON_BLAST_RADIUS, CANNON_BLAST_DAMAGE * enemyHealthScale(), BLAST_COLOR, {
    isRaw: true,
    ignoresBonuses: true,
    source: 'cannon',
    stunSeconds: 1.2,
  });
  emitParticles(x, y, BLAST_COLOR, 24);
  emitParticles(x, y, '#fff1c9', 14);
  shakeScreen(14);
  sounds.blast();
  sounds.evolve();
  gainLevel();
  showMessage('Boom! You gain a level');
}

function removeCannon() {
  const { map } = state;
  map.obstacles = map.obstacles.filter(({ kind }) => kind !== 'cannon');
}
