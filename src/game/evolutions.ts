/** Evolved powers: when they are offered, and what they add. */
import type { Enemy, EvolutionId, PowerId, Shot } from '../types/index.ts';
import { sounds } from '../core/sound.ts';
import { hypot, random, TAU } from '../core/utils.ts';
import { EVOLUTION_RANK, EVOLUTION_UNLOCK_ACT, EVOLUTIONS } from '../data/evolutions.ts';
import { POWERS } from '../data/powers.ts';
import { bank } from '../save/bank.ts';
import { showMessage } from '../ui/hud.ts';
import { canBeHit, damageEnemy } from './combat.ts';
import { emitParticles, emitRing } from './effects.ts';
import { evolutionsOfAct } from './power-pool.ts';
import { BOLT_SPEED, findNearestEnemies, smokeRadius } from './powers.ts';
import { state } from './state.ts';

/** Comets leave no more fire while this many patches are burning. */
const MAX_COMET_PATCHES = 150;
const COMET_PATCH_SPACING = 75;
/** Nothing shatters while this many shots are in the air, or it would never end. */
const MAX_SHOTS_TO_SHATTER = 90;
const SHARD_COUNT = 5;
const SHARD_SPEED = 460;

function canEvolve(id: PowerId): id is EvolutionId {
  return id in EVOLUTIONS;
}

/** Whether powers can evolve at all. Defeating the first boss unlocks it. */
export function areEvolutionsUnlocked() {
  return bank.actsBeaten >= EVOLUTION_UNLOCK_ACT;
}

/** Whether a power has evolved in this run. */
export function hasEvolved(id: PowerId) {
  return canEvolve(id) && Boolean(state.evolutions[id]);
}

/** The powers that could evolve right now. */
export function readyEvolutions() {
  if (!areEvolutionsUnlocked()) {
    return [];
  }
  return evolutionsOfAct(state.act).filter((id) => {
    const hasRank = (state.powers[id] ?? 0) >= EVOLUTION_RANK;
    const hasPartner = Boolean(state.powers[EVOLUTIONS[id].partner]);
    return hasRank && hasPartner && !state.evolutions[id];
  });
}

/** The lines on a power's card that say what it could lead to, or an empty string. */
export function evolutionHint(id: PowerId) {
  if (!areEvolutionsUnlocked()) {
    return '';
  }
  const hints: string[] = [];
  const waitingEvolutions = evolutionsOfAct(state.act).filter((other) => !state.evolutions[other]);
  for (const other of waitingEvolutions) {
    const { name, partner } = EVOLUTIONS[other];
    if (other === id) {
      hints.push(`Rank ${EVOLUTION_RANK} with ${POWERS[partner].name}: ${name}`);
    } else if (partner === id && state.powers[other]) {
      hints.push(`Lets ${POWERS[other].name} evolve at rank ${EVOLUTION_RANK}`);
    }
  }
  return hints.join('<br>');
}

/** Evolves a power for the rest of the run, and celebrates it. */
export function evolve(id: EvolutionId) {
  const { hero } = state;
  state.evolutions[id] = true;
  state.screenShake = 10;
  sounds.evolve();
  for (let index = 0; index < 3; index++) {
    emitRing(hero.x, hero.y, 130 + index * 90, 0.4 + index * 0.12, POWERS[id].color);
  }
  showMessage(EVOLUTIONS[id].name, `${POWERS[id].name} evolved`);
}

/** Storm bells: lightning from where a bell landed, as strong as the player's Arc chain. */
export function castStormBell(x: number, y: number) {
  const rank = state.powers.chain ?? 1;
  const maxTargets = 5 + Math.floor(rank / 2);
  for (const enemy of findNearestEnemies(x, y, 230 * state.totals.area, maxTargets)) {
    state.effects.push({
      kind: 'arc',
      points: [
        [x, y],
        [enemy.x, enemy.y],
      ],
      secondsLeft: 0.2,
      totalSeconds: 0.2,
    });
    damageEnemy(enemy, 10 + 2.4 * rank, { source: 'storm', origin: { x, y } });
  }
}

/** Reaper's wheel: how far away monsters are dragged towards the smoke. */
export function reaperPullRadius() {
  return smokeRadius() * 1.7;
}

/** Reaper's wheel: drags monsters into the smoke. */
export function pullIntoSmoke(deltaSeconds: number) {
  const { hero } = state;
  const outerRadius = reaperPullRadius();
  const innerRadius = smokeRadius() * 0.55;
  for (const enemy of state.enemies) {
    if (!canBeHit(enemy) || enemy.isBoss || enemy.isAsleep || enemy.leap) {
      continue;
    }
    const distance = hypot(hero.x - enemy.x, hero.y - enemy.y);
    if (distance > innerRadius && distance < outerRadius) {
      const speed = enemy.elite ? 35 : 95;
      enemy.x += ((hero.x - enemy.x) / distance) * speed * deltaSeconds;
      enemy.y += ((hero.y - enemy.y) / distance) * speed * deltaSeconds;
    }
  }
}

/** Comets: fire along the path of a bolt, as strong as the player's Burning wake. */
export function leaveCometTrail(shot: Shot, deltaSeconds: number) {
  if (shot.distanceSinceFire === undefined) {
    return;
  }
  shot.distanceSinceFire += BOLT_SPEED * deltaSeconds;
  const isDue = shot.distanceSinceFire >= COMET_PATCH_SPACING;
  if (!isDue || state.firePatches.length > MAX_COMET_PATCHES) {
    return;
  }
  shot.distanceSinceFire = 0;
  const rank = state.powers.burningWake ?? 1;
  state.firePatches.push({
    x: shot.x,
    y: shot.y,
    radius: (24 + rank) * state.totals.area,
    secondsLeft: 1.5,
    damage: 15 + 4 * rank,
    isFriendly: true,
    source: 'comets',
  });
}

/** Glass winter: the frost pulse stops monsters completely for a moment. */
export function freezeEnemy(enemy: Enemy) {
  if (enemy.isBoss) {
    return;
  }
  enemy.stunSeconds = Math.max(enemy.stunSeconds, enemy.elite ? 0.35 : 0.9);
  enemy.frozenUntil = state.time + enemy.stunSeconds;
  if (!enemy.elite) {
    enemy.leap = null;
  }
}

/** Glass winter: a slowed monster that dies bursts into ice shards. */
export function shatterEnemy(enemy: Enemy) {
  if (state.shots.length > MAX_SHOTS_TO_SHATTER) {
    return;
  }
  const rank = state.powers.frost ?? 1;
  const startAngle = random() * TAU;
  emitParticles(enemy.x, enemy.y, '#c9f1ff', 5);
  for (let index = 0; index < SHARD_COUNT; index++) {
    const angle = startAngle + (index * TAU) / SHARD_COUNT;
    state.shots.push({
      x: enemy.x,
      y: enemy.y,
      velocityX: Math.cos(angle) * SHARD_SPEED,
      velocityY: Math.sin(angle) * SHARD_SPEED,
      secondsLeft: 0.38,
      damage: 7 + 2.6 * rank,
      pierceLeft: 1,
      alreadyHit: new Set([enemy]),
      isIceShard: true,
      source: 'shatter',
    });
  }
}
