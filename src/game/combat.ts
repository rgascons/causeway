/** Damage in both directions, and what happens when something dies. */
import type { EliteEnemy, Enemy, Gate, HitOptions, Pack } from '../types/index.ts';
import { sounds } from '../core/sound.ts';
import { hypot, random, randomBetween } from '../core/utils.ts';
import { bossDamageMultiplier, bossHealthFloor, finishBossFight } from '../enemies/boss.ts';
import { populateZone } from '../enemies/horde.ts';
import { hangingMultiplier } from '../enemies/hauler.ts';
import { lamplightMultiplier } from '../enemies/lamplight.ts';
import { lightFuse } from '../enemies/powder.ts';
import { isBlockedByShield, wearShield } from '../enemies/shield.ts';
import { enrageTwinOf } from '../enemies/twins.ts';
import { logEvent, saveRun } from '../save/log.ts';
import { TUNING } from '../tuning.ts';
import { showMessage, updateProgressBar } from '../ui/hud.ts';
import { celebrateSecondWind, emitParticles, emitRing } from './effects.ts';
import { shatterEnemy } from './evolutions.ts';
import { healWithText } from './healing.ts';
import { makeItem } from './items.ts';
import { lanternMultiplier } from './lantern.ts';
import { gainLevel } from './levels.ts';
import { spawnDrop } from './loot.ts';
import { finishRun } from './run.ts';
import {
  addToTally,
  currentMapIndex,
  enemyHealthScale,
  hasRouteEffect,
  runProgress,
  state,
} from './state.ts';

/** Enemies closer than this take more damage from a Reaping item. */
const REAP_DISTANCE = 170;
const MAX_FLOATING_TEXTS = 70;
export const PLATE_COLOR = '#d5dbe2';
/** An enemy only flashes if at least this share of a hit gets through. */
const MIN_SHARE_TO_FLASH = 0.1;
/** Seconds after a hit during which the player cannot be hurt again. */
const SECONDS_BETWEEN_HITS = 0.32;

// ---------- hurting enemies ----------

/** Whether hits can hurt an enemy at all. Attacks ignore those they cannot, and pass through. */
export function canBeHit(enemy: Enemy) {
  return !enemy.isDead && !enemy.isBuried && !enemy.isIronclad;
}

/** Damage after the player's bonuses, and whether it was a critical hit. */
function rollDamage(enemy: Enemy, baseDamage: number, options: HitOptions) {
  const { totals, hero } = state;
  let damage = baseDamage;
  let isCritical = false;
  if (!options.ignoresBonuses) {
    damage *= totals.damage * randomBetween(0.9, 1.1);
  }
  if (!options.isRaw && random() < totals.criticalChance) {
    damage *= 2;
    isCritical = true;
  }
  if (!options.ignoresBonuses) {
    damage *= lanternMultiplier(enemy);
    if (totals.brittle && enemy.slowSeconds > 0) {
      damage *= 1 + totals.brittle;
    }
    if (totals.ruthless && enemy.stunSeconds > 0) {
      damage *= 1 + totals.ruthless;
    }
    if (totals.reap && hypot(enemy.x - hero.x, enemy.y - hero.y) < REAP_DISTANCE) {
      damage *= 1 + totals.reap;
    }
  }
  damage *= lamplightMultiplier(enemy) * hangingMultiplier(enemy);
  if (enemy.isBoss) {
    damage *= bossDamageMultiplier(enemy);
    damage = Math.min(damage, enemy.health - bossHealthFloor(enemy));
  }
  return { damage, isCritical };
}

/** Lets a number float up from an enemy that was hit. */
function showDamage(enemy: Enemy, damage: number, isCritical: boolean) {
  if (state.floatingTexts.length >= MAX_FLOATING_TEXTS || damage < 1) {
    return;
  }
  state.floatingTexts.push({
    x: enemy.x + randomBetween(-8, 8),
    y: enemy.y,
    height: 34 * enemy.scale,
    text: Math.round(damage),
    secondsLeft: 0.6,
    isCritical,
    isWeak: enemy.isInLamplight,
  });
}

/** Hits an enemy. It dies if that takes the last of its health. */
export function damageEnemy(enemy: Enemy, baseDamage: number, options: HitOptions = {}) {
  if (!canBeHit(enemy) || baseDamage <= 0) {
    return;
  }
  enemy.isAsleep = false;
  const { damage, isCritical } = rollDamage(enemy, baseDamage, options);
  if (damage <= 0) {
    return;
  }
  if (isBlockedByShield(enemy, options)) {
    wearShield(enemy, damage);
    return;
  }

  const damageThatCounts = Math.min(damage, Math.max(0, enemy.health));
  addToTally(state.damageDealt, options.source ?? 'other', damageThatCounts);
  state.damageSinceSample += damageThatCounts;
  enemy.health -= damage;
  // hits that hardly matter should not look as if they did
  enemy.flashSeconds = lamplightMultiplier(enemy) < MIN_SHARE_TO_FLASH ? 0 : 0.09;

  if (!options.isRaw) {
    sounds.hit();
  }
  showDamage(enemy, damage, isCritical);
  if (state.totals.ignite && !options.isRaw) {
    enemy.burnSeconds = 2.5;
    enemy.burnDamage = Math.max(enemy.burnDamage, damage * state.totals.ignite);
  }
  if (options.knockbackX && !enemy.elite && !enemy.isBoss) {
    enemy.knockbackX += options.knockbackX;
    enemy.knockbackY += options.knockbackY ?? 0;
  }
  if (enemy.health <= 0) {
    killEnemy(enemy, options);
  }
}

/** Damages everything in a circle, optionally stunning it or pushing it away from the middle. */
export function explode(
  x: number,
  y: number,
  radius: number,
  damage: number,
  color: string,
  options: HitOptions = {},
) {
  emitRing(x, y, radius, 0.3, color, true);
  for (const enemy of state.enemies) {
    const distance = hypot(enemy.x - x, enemy.y - y);
    if (!canBeHit(enemy) || distance >= radius + enemy.radius) {
      continue;
    }
    if (options.stunSeconds && !enemy.isBoss) {
      enemy.stunSeconds = options.stunSeconds;
    }
    const hit: HitOptions = { origin: { x, y }, ...options };
    if (options.pushForce) {
      hit.knockbackX = ((enemy.x - x) / (distance || 1)) * options.pushForce;
      hit.knockbackY = ((enemy.y - y) / (distance || 1)) * options.pushForce;
    }
    damageEnemy(enemy, damage, hit);
  }
}

// ---------- slain enemies ----------

/** Kills an enemy, with everything that follows from it. */
export function killEnemy(enemy: Enemy, options: HitOptions) {
  enemy.isDead = true;
  state.kills++;
  if (enemy.isBoss) {
    finishBossFight(enemy);
    return;
  }

  const eliteColor = enemy.elite === 'blue' ? '#5aa9ff' : '#ffd23f';
  emitParticles(enemy.x, enemy.y, enemy.elite ? eliteColor : '#a5505a', enemy.elite ? 16 : 6);
  if (enemy.xp) {
    const xp = enemy.xp * TUNING.mapXpMultiplier(currentMapIndex());
    spawnDrop({ kind: 'xp', amount: Math.round(xp) }, enemy.x, enemy.y);
  }
  if (state.evolutions.frost && enemy.slowSeconds > 0) {
    shatterEnemy(enemy);
  }
  if (state.totals.volatile && !enemy.elite && options.source !== 'volatile') {
    explodeCorpse(enemy, state.totals.volatile);
  }
  if (enemy.kind === 'powderCarrier') {
    lightFuse(enemy);
  }
  if (enemy.elite) {
    rewardElite(enemy);
  } else if (enemy.xp && state.totals.gilded && random() < state.totals.gilded) {
    dropGold(enemy, 1);
  }
}

function explodeCorpse(enemy: Enemy, damage: number) {
  state.delayedActions.push({
    secondsLeft: 0.12,
    run: () =>
      explode(enemy.x, enemy.y, 75 * state.totals.area, damage, '#ff9a4a', {
        isRaw: true,
        source: 'volatile',
      }),
  });
}

function dropGold({ x, y }: Enemy, multiplier: number) {
  const base = randomBetween(3, 6) * (1 + runProgress());
  const amount = Math.round(base * state.totals.gold * multiplier);
  spawnDrop({ kind: 'gold', amount }, x, y);
}

/** Twins share what a single yellow elite would drop. */
function goldDropsOf(elite: EliteEnemy) {
  if (elite.elite === 'blue') {
    return 2;
  }
  return elite.kind === 'twin' ? 4 : 7;
}

function rewardElite(enemy: EliteEnemy) {
  const { pack } = enemy;
  pack.aliveCount--;
  state.eliteKills++;
  if (enemy.kind === 'twin') {
    enrageTwinOf(enemy);
  }
  const goldDrops = goldDropsOf(enemy);
  for (let index = 0; index < goldDrops; index++) {
    dropGold(enemy, pack.goldMultiplier ?? 1);
  }
  if (state.totals.harvest) {
    healWithText(state.totals.harvest, 'item');
  }
  if (pack.aliveCount <= 0) {
    rewardPack(pack, enemy);
  }
}

/** The last of a pack drops a heart and perhaps an item, and opens the gate it guarded. */
function rewardPack(pack: Pack, lastEnemy: EliteEnemy) {
  const { x, y } = lastEnemy;
  const itemChance = TUNING.itemChance * (hasRouteEffect('luck') ? 2 : 1);
  const dropsItem = pack.alwaysDropsItem || random() < itemChance;
  const fightSeconds = pack.startedAt ? state.time - pack.startedAt : 0;
  logEvent('pack', {
    elite: pack.kind,
    monster: lastEnemy.kind,
    modifiers: pack.modifiers,
    source: pack.source,
    seconds: Number(fightSeconds.toFixed(1)),
    item: dropsItem,
    health: Math.round(state.hero.health),
  });
  if (dropsItem) {
    spawnDrop({ kind: 'item', item: makeItem(pack.dropsRareItems) }, x, y);
  }
  spawnDrop({ kind: 'heal', amount: pack.kind === 'blue' ? 8 : 20 }, x, y);
  if (pack.gate) {
    if (pack.startedAt) {
      state.gateFightSeconds.push(fightSeconds);
    }
    openGate(pack.gate);
  }
}

function openGate(gate: Gate) {
  gate.isOpen = true;
  sounds.gate();
  showMessage('The gate falls. You gain a level');
  void saveRun();
  gainLevel();
  populateZone(gate.index + 1);
  updateProgressBar();
  state.pathfindingCooldown = 0;
}

// ---------- hurting the player ----------

/** What a hit does after smoke, curses and armor. Every hit does at least 1. */
function reduceDamage(damage: number, attacker?: Enemy) {
  const { totals, powers } = state;
  const smokeRank = powers.smoke ?? 0;
  const isWeakened = attacker !== undefined && attacker.weakenedUntil > state.time;
  const smokeFactor = isWeakened ? 0.78 - 0.035 * smokeRank : 1;
  const curseFactor = hasRouteEffect('frail') ? 1.25 : 1;
  const blockedBySmoke =
    totals.pall && smokeRank ? Math.min(8, state.enemiesInSmoke * totals.pall) : 0;
  const scaled = damage * TUNING.playerDamageMultiplier * smokeFactor * curseFactor;
  return Math.max(1, scaled - totals.armor - blockedBySmoke);
}

/**
 * Hits the player, and returns whether it hurt. It does not while they are dodging, or right
 * after another hit. `source` names the attack in the run log.
 */
export function damageHero(baseDamage: number, source: string, attacker?: Enemy) {
  const { hero } = state;
  if (state.isOver) {
    return false;
  }
  if (hero.dashSeconds > 0) {
    // one dodge counts once, however many hits it avoids
    if (!hero.hasDodgedHit) {
      hero.hasDodgedHit = true;
      addToTally(state.attacksDodged, source);
    }
    return false;
  }
  if (hero.invulnerableSeconds > 0 || blockWithPlate()) {
    return false;
  }

  const damage = reduceDamage(baseDamage, attacker);
  hero.health -= damage;
  hero.invulnerableSeconds = SECONDS_BETWEEN_HITS;
  addToTally(state.damageTaken, source, damage);
  addToTally(state.hitsTaken, source);
  state.lastHitBy = source;
  state.screenShake = 7;
  sounds.hurt();

  retaliateWithSpite();
  if (hero.health <= 0 && state.secondWinds > 0) {
    useSecondWind();
  }
  if (hero.health <= 0) {
    hero.health = 0;
    finishRun('died');
  }
  return true;
}

/** Plated items block one hit completely, and then need time to grow a new plate. */
function blockWithPlate() {
  const { hero, totals } = state;
  if (!totals.plated || state.time < state.plateReadyAt) {
    return false;
  }
  state.plateReadyAt = state.time + totals.plated;
  hero.invulnerableSeconds = SECONDS_BETWEEN_HITS;
  emitRing(hero.x, hero.y, 60, 0.3, PLATE_COLOR);
  emitParticles(hero.x, hero.y, PLATE_COLOR, 10);
  sounds.shieldBreak();
  return true;
}

/** Spiteful items hurt everything near a player who is hit, at most once a second. */
function retaliateWithSpite() {
  const { hero, totals } = state;
  const { spite } = totals;
  if (!spite || state.time <= state.nextSpiteAt) {
    return;
  }
  state.nextSpiteAt = state.time + 1;
  state.delayedActions.push({
    secondsLeft: 0.01,
    run: () =>
      explode(hero.x, hero.y, 150, spite, '#ff4d6d', {
        isRaw: true,
        source: 'spite',
        pushForce: 420,
      }),
  });
}

/** Survives a deadly hit with half health, and throws everything back. */
function useSecondWind() {
  const { hero } = state;
  state.secondWinds--;
  hero.health = state.totals.maxHealth * 0.5;
  hero.invulnerableSeconds = 2;
  logEvent('secondWind');
  state.delayedActions.push({
    secondsLeft: 0.01,
    run: () =>
      explode(hero.x, hero.y, 260, 40 * enemyHealthScale(), '#f3ead8', {
        isRaw: true,
        source: 'second wind',
        pushForce: 700,
      }),
  });
  celebrateSecondWind(hero.x, hero.y);
  sounds.secondWind();
  showMessage('Second wind!', 'You died, and got back up with half your health');
}
