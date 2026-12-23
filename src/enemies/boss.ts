/**
 * The fight with the Drowned Bellringer: how it starts, its three phases, and how it ends.
 * What he does during it is in boss-attacks.ts, and his numbers are in data/boss.ts.
 */
import type { BossEnemy, BossFight, BossState } from '../types/index.ts';
import { sounds } from '../core/sound.ts';
import { hypot, randomBetween } from '../core/utils.ts';
import { BOSS, BOSS_SLAM } from '../data/boss.ts';
import { CURRENT_ACT } from '../data/acts.ts';
import { damageHero } from '../game/combat.ts';
import { emitParticles, emitRing } from '../game/effects.ts';
import { gainLevel } from '../game/levels.ts';
import { spawnDrop } from '../game/loot.ts';
import { enemyDamageScale, hasRouteEffect, runProgress, state } from '../game/state.ts';
import { recordActWin } from '../save/bank.ts';
import { logEvent, saveRun } from '../save/log.ts';
import { showMessage } from '../ui/hud.ts';
import { fellEveryone, getArena, raiseDrowned } from './arena.ts';
import { updateBossState, updateHazards, updateShockwaves } from './boss-attacks.ts';
import { setMaxHealth, spawnEnemy } from './spawn.ts';

const PHASE_COUNT = 3;
const LAST_PHASE = PHASE_COUNT - 1;
const FALL_SECONDS = 1.5;
/** Seconds after his death before the exit opens, so the player sees him fall. */
const EXIT_DELAY = 1.6;
/** In practice he drops only this share of his gold. */
const PRACTICE_GOLD_SHARE = 0.25;
const BELL_COLOR = '#7fd6c8';
const GOLD_COLOR = '#ffd23f';

/** States in which touching him hurts. */
const TOUCHABLE_STATES: ReadonlySet<BossState> = new Set(['walk', 'call', 'ring']);

/** Whether the fight has begun and he has not fallen yet. */
export function isBossFightActive() {
  return state.bossFight !== null && !state.bossFight.isWon;
}

/** Whether the player may leave the map. On the last one, the boss has to fall first. */
export function isExitOpen() {
  const { map, bossFight, time } = state;
  if (!map.arena) {
    return true;
  }
  return bossFight !== null && bossFight.isWon && time > bossFight.endedAt + EXIT_DELAY;
}

/** The boss's health as a share of its maximum. It is full until he has landed. */
export function bossHealthShare() {
  const boss = state.bossFight?.boss;
  return boss ? boss.health / boss.maxHealth : 1;
}

/** His health at which the given phase ends. */
function phaseEndHealth(boss: BossEnemy, phase: number) {
  return (boss.maxHealth * (LAST_PHASE - phase)) / PHASE_COUNT;
}

/**
 * The health he cannot drop below yet. Every phase has to be seen, so he stops just past the end
 * of one until the next has begun.
 */
export function bossHealthFloor(boss: BossEnemy) {
  const phase = state.bossFight?.phase ?? 0;
  return phase < LAST_PHASE ? phaseEndHealth(boss, phase) - 1 : 0;
}

function logBossEvent(step: string) {
  const fight = state.bossFight!;
  logEvent('boss', {
    step,
    seconds: Number((state.time - fight.startedAt).toFixed(1)),
    health: Math.round(state.hero.health),
  });
}

/** Shuts the player in, and marks the spot where the boss is about to land. */
export function startBossFight() {
  const { map } = state;
  const arena = getArena();
  map.gates.at(-1)!.isOpen = false;
  state.pathfindingCooldown = 0;
  state.reserves = 0;
  state.roamingPacksLeft = 0;
  for (const enemy of state.enemies) {
    if (hypot(enemy.x - arena.x, enemy.y - arena.y) > arena.radius + 15) {
      enemy.isDead = true;
    }
  }
  state.bossFight = {
    phase: 0,
    state: 'fall',
    stateSeconds: FALL_SECONDS,
    startedAt: state.time,
    endedAt: 0,
    isWon: false,
    attackBag: [],
    lastAttack: null,
    repeatsLeft: 0,
    shockwaves: [],
    hazards: [
      {
        x: arena.x,
        y: arena.y,
        radius: BOSS_SLAM.landingRadius,
        secondsLeft: FALL_SECONDS,
        totalSeconds: FALL_SECONDS,
        damage: BOSS.slamDamage,
        name: BOSS_SLAM.name,
      },
    ],
    reinforcementCooldown: 3,
    orbAngle: 0,
    chargeAngle: null,
    hasChargeHit: false,
  };
  logBossEvent('start');
  sounds.gate();
  sounds.toll();
  showMessage('The way shuts behind you', 'Lure his charge into a column to stun him');
  void saveRun();
}

function landBoss(fight: BossFight) {
  const { x, y } = getArena();
  const boss = spawnEnemy<BossEnemy>('boss', x, y, {
    isBoss: true,
    scale: BOSS.scale,
    radius: BOSS.radius,
  });
  setMaxHealth(boss, BOSS.health * (hasRouteEffect('tough') ? 1.3 : 1));
  fight.boss = boss;
  fight.state = 'stuck';
  fight.stateSeconds = 0.9;
  emitParticles(x, y, BELL_COLOR, 20);
  raiseDrowned(12);
}

/** He stops whatever he was doing, calls more of the drowned, and the player gains a level. */
function startNextPhase(boss: BossEnemy, fight: BossFight) {
  fight.phase++;
  fight.state = 'call';
  fight.stateSeconds = 1.5;
  fight.shockwaves = [];
  fight.hazards = [];
  fight.attackBag = [];
  fight.chargeAngle = null;
  fight.reinforcementCooldown = BOSS.reinforcementInterval + 2;
  boss.leap = null;
  boss.castSeconds = 0;
  boss.stunSeconds = 0;
  state.telegraphs = state.telegraphs.filter((telegraph) => telegraph.enemy !== boss);

  for (let group = 0; group < 3; group++) {
    raiseDrowned(6 + fight.phase * 2);
  }
  spawnDrop({ kind: 'heal', amount: 20 }, boss.x, boss.y);
  spawnDrop({ kind: 'heal', amount: 20 }, boss.x, boss.y);
  gainLevel();
  state.screenShake = 10;
  sounds.toll();
  emitRing(boss.x, boss.y, 300, 0.6, BELL_COLOR);
  showMessage(fight.phase === LAST_PHASE ? 'The last toll' : 'He rings for the drowned');
  logBossEvent(`phase ${fight.phase + 1}`);
}

/** Called when the boss dies: everything falls silent, and the exit opens a moment later. */
export function finishBossFight(boss: BossEnemy) {
  const fight = state.bossFight!;
  fight.isWon = true;
  fight.endedAt = state.time;
  // whatever he was about to do, he no longer will
  boss.leap = null;
  fight.chargeAngle = null;
  fight.shockwaves = [];
  fight.hazards = [];
  state.orbs = [];
  state.telegraphs = [];
  state.screenShake = 16;
  state.eliteKills++;
  state.bestProgress = 1;
  state.map.gates.at(-1)!.isOpen = true;

  fellEveryone();
  for (let index = 0; index < 5; index++) {
    const color = index % 2 ? GOLD_COLOR : BELL_COLOR;
    emitRing(boss.x, boss.y, 140 + index * 90, 0.5 + index * 0.12, color);
  }
  for (let index = 0; index < 4; index++) {
    emitParticles(boss.x, boss.y, index % 2 ? GOLD_COLOR : '#2f7f78', 22);
  }
  dropBossGold(boss);
  logBossEvent('won');
  sounds.toll();
  sounds.level();
  // practice does not count: the reward is for crossing the whole act
  state.isFirstActWin = state.record.startedFrom === 'start' && recordActWin(CURRENT_ACT);
  showMessage(
    'The bell falls silent',
    state.isFirstActWin
      ? 'Your powers can now evolve. Step into the light'
      : 'Step into the light to finish the act',
  );
}

function dropBossGold(boss: BossEnemy) {
  const share = state.record.startedFrom === 'boss' ? PRACTICE_GOLD_SHARE : 1;
  for (let index = 0; index < 18; index++) {
    const base = randomBetween(3, 6) * (1 + runProgress()) * 1.6;
    const amount = Math.round(base * state.totals.gold * share);
    spawnDrop({ kind: 'gold', amount }, boss.x, boss.y);
  }
}

/** Tops up the drowned now and then, more of them in later phases. */
function sendReinforcements(fight: BossFight, deltaSeconds: number) {
  fight.reinforcementCooldown -= deltaSeconds;
  if (fight.reinforcementCooldown > 0) {
    return;
  }
  fight.reinforcementCooldown = BOSS.reinforcementInterval;
  const enemyCount = state.enemies.filter((enemy) => !enemy.isBoss && !enemy.isDead).length;
  const missingCount = BOSS.maxReinforcements[fight.phase] - enemyCount;
  if (missingCount > 0) {
    raiseDrowned(Math.min(missingCount, BOSS.reinforcementGroups[fight.phase]));
  }
}

function isPhaseOver(boss: BossEnemy, fight: BossFight) {
  const isBusy = boss.leap?.phase === 'air' || fight.state === 'charge';
  return fight.phase < LAST_PHASE && !isBusy && boss.health <= phaseEndHealth(boss, fight.phase);
}

function hitOnContact(boss: BossEnemy, fight: BossFight, distance: number, deltaSeconds: number) {
  boss.contactCooldown -= deltaSeconds;
  const canHit = boss.contactCooldown <= 0 && TOUCHABLE_STATES.has(fight.state);
  if (!canHit || distance >= boss.radius + 20) {
    return;
  }
  if (damageHero(BOSS.contactDamage * enemyDamageScale(), 'boss touch', boss)) {
    boss.contactCooldown = 0.7;
  }
}

/** Starts the fight when the player steps into the arena, and runs it from then on. */
export function updateBoss(deltaSeconds: number) {
  const { hero, map, bossFight: fight } = state;
  if (!map.arena || fight?.isWon) {
    return;
  }
  if (!fight) {
    if (hypot(hero.x - map.arena.x, hero.y - map.arena.y) < map.arena.radius - 70) {
      startBossFight();
    }
    return;
  }

  fight.stateSeconds -= deltaSeconds;
  updateShockwaves(fight, deltaSeconds);
  if (!state.isOver) {
    updateHazards(fight, deltaSeconds);
  }
  if (state.isOver) {
    return;
  }
  if (!fight.boss) {
    if (fight.stateSeconds <= 0) {
      landBoss(fight);
    }
    return;
  }
  updateLandedBoss(fight.boss, fight, deltaSeconds);
}

function updateLandedBoss(boss: BossEnemy, fight: BossFight, deltaSeconds: number) {
  const { hero } = state;
  sendReinforcements(fight, deltaSeconds);
  if (isPhaseOver(boss, fight)) {
    startNextPhase(boss, fight);
    return;
  }
  // measured before he moves, so touching him is judged by what the player saw
  const distance = hypot(hero.x - boss.x, hero.y - boss.y) || 1;
  const isHelpless = fight.state === 'stuck' || fight.state === 'crash';
  boss.stunSeconds = isHelpless ? Math.max(0.01, fight.stateSeconds) : 0;
  updateBossState(boss, fight, deltaSeconds);
  if (state.isOver) {
    return;
  }
  if (fight.state !== 'orbs') {
    boss.castSeconds = 0;
  }
  hitOnContact(boss, fight, distance, deltaSeconds);
}
