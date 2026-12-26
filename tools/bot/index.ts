/**
 * A bot that plays whole runs, to check balance and to find crashes.
 *
 * It reacts faster than people do but reads orbs badly, so compare its results with each other
 * rather than with a person's.
 */
import '../fake-browser.ts';
import type { BossFight } from '../../src/types/index.ts';
import type { BotOptions } from './options.ts';

// the game needs the fake page, so it can only be loaded after that
await import('../../src/main.ts');
const { BELLRINGER } = await import('../../src/data/boss.ts');
const { EVOLUTION_UNLOCK_ACT } = await import('../../src/data/evolutions.ts');
const { camera } = await import('../../src/draw/view.ts');
const { updateEffects } = await import('../../src/game/effects.ts');
const { readyEvolutions } = await import('../../src/game/evolutions.ts');
const { createBustedBuild, createSampleBuild, startPractice } =
  await import('../../src/game/practice.ts');
const { isBossFightActive } = await import('../../src/enemies/boss.ts');
const { startRide, startRideAtStation } = await import('../../src/game/ride.ts');
const { startRun } = await import('../../src/game/run.ts');
const game = await import('../../src/game/state.ts');
const { TICK_SECONDS, updateGame } = await import('../../src/game/update.ts');
const { createEmptyBank, replaceBank } = await import('../../src/save/bank.ts');
const { BossFighter } = await import('./boss-fight.ts');
const { LampWatcher } = await import('./lamp-watcher.ts');
const { answerDialog } = await import('./menus.ts');
const { rideTrain } = await import('./ride.ts');
const { crossMap, walkThroughCamp } = await import('./travel.ts');

export type { BotOptions };

/** A bot that is still playing after this long is stuck. */
const MAX_RUN_SECONDS = 2700;
const ORB_DAMAGE = BELLRINGER.orbDamage;

function startBotRun(options: BotOptions) {
  BELLRINGER.orbDamage = options.avoidsOrbs ? 0 : ORB_DAMAGE;
  replaceBank({
    ...createEmptyBank(),
    upgrades: { ...options.upgrades },
    actsBeaten: options.canEvolve === false ? 0 : EVOLUTION_UNLOCK_ACT,
  });
  if (options.ridesTrain) {
    if (options.startsAtStation) {
      startRideAtStation(options.classId, options.startsAtStation);
    } else {
      startRide(options.classId);
    }
  } else if (options.isBusted) {
    startPractice(createBustedBuild(options.classId, options.act), true, options.act);
  } else if (options.startsAtBoss || options.startsAtCamp) {
    const build = createSampleBuild(options.startsAtBoss, options.classId, options.act);
    startPractice(build, options.startsAtBoss, options.act);
  } else {
    startRun(options.classId, options.act);
  }
  const { state } = game;
  if (options.powers) {
    state.powers = { ...options.powers };
    for (const id of readyEvolutions()) {
      state.evolutions[id] = true;
    }
  }
}

function playTick(options: BotOptions, fighter: InstanceType<typeof BossFighter>) {
  const { state } = game;
  const { hero } = state;
  if (isBossFightActive()) {
    fighter.act();
  } else if (state.ride) {
    rideTrain(options);
  } else if (state.map.isCamp) {
    walkThroughCamp();
  } else {
    crossMap(options);
  }

  const healthBefore = hero.health;
  updateGame(TICK_SECONDS);
  const healthLost = healthBefore - hero.health;
  if (healthLost > 0 && !state.isOver) {
    hero.health += healthLost * (options.damageForgiven ?? 0);
  }
  updateEffects(TICK_SECONDS);
  camera.x = hero.x;
  camera.y = hero.y;
}

type Lamp = InstanceType<typeof LampWatcher>;

function summarizeBossFight(fight: BossFight, time: number, lamp: Lamp) {
  return {
    isWon: fight.isWon,
    /** 0, 1 or 2. */
    phase: fight.phase,
    seconds: (fight.isWon ? fight.endedAt : time) - fight.startedAt,
    /** Only the Foreman has one. */
    lamp: {
      secondsOut: lamp.secondsOut,
      blastCount: lamp.blastCount,
      fallCount: lamp.fallCount,
      firstOutAt: lamp.firstOutAt,
    },
  };
}

/** Plays one run from start to finish. */
export function playRun(options: BotOptions = {}) {
  startBotRun(options);
  const { state } = game;
  const fighter = new BossFighter(options);
  const lamp = new LampWatcher();
  while (!state.isOver && state.time < MAX_RUN_SECONDS) {
    if (state.dialogActions) {
      answerDialog(options);
    } else {
      playTick(options, fighter);
      if (state.bossFight?.boss && !state.bossFight.isWon) {
        lamp.look(state.bossFight, state.time, TICK_SECONDS);
      }
    }
  }
  const { record, bossFight } = state;
  return {
    isWon: record.result === 'won',
    /** False if it got stuck. */
    isFinished: state.isOver,
    stage: state.stage,
    level: state.level,
    seconds: state.time,
    goldKept: record.goldKept ?? 0,
    maps: record.maps,
    evolutions: record.events
      .filter(({ kind }) => kind === 'evolve')
      .map(({ picked, level }) => ({ id: String(picked), level: Number(level) })),
    bossFight: bossFight && summarizeBossFight(bossFight, state.time, lamp),
  };
}

export type BotRun = ReturnType<typeof playRun>;
