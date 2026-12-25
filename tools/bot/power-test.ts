/** Measures how much a set of powers does to an ordinary map, while nothing can kill the player. */
import type { EvolutionId, Powers, SpecialId } from '../../src/types/index.ts';
import '../fake-browser.ts';

// the game needs the fake page, so it can only be loaded after that
await import('../../src/main.ts');
const { SPECIAL_EFFECTS } = await import('../../src/data/items.ts');
const { camera } = await import('../../src/draw/view.ts');
const { updateEffects } = await import('../../src/game/effects.ts');
const { enterStage, startRun } = await import('../../src/game/run.ts');
const game = await import('../../src/game/state.ts');
const { recalculateTotals } = await import('../../src/game/totals.ts');
const { TICK_SECONDS, updateGame } = await import('../../src/game/update.ts');
const { createEmptyBank, replaceBank } = await import('../../src/save/bank.ts');
const { PLAYS_LIKE_A_PERSON } = await import('./players.ts');
const { crossMap } = await import('./travel.ts');

/** Where the test happens: the second map of act 2, which is in the middle of the game so far. */
const ACT = 2;
const STAGE = 1;
const TILE = 'mine';
const TEST_SECONDS = 45;

export interface PowerTestOptions {
  powers: Powers;
  evolution?: EvolutionId;
  /** The effect of the only item, at full strength. */
  effect?: SpecialId;
}

function startTest({ powers, evolution, effect }: PowerTestOptions) {
  replaceBank({ ...createEmptyBank(), actsBeaten: ACT });
  startRun('lamplighter', ACT);
  enterStage(STAGE, { tile: TILE });
  const { state } = game;
  state.startingPicks = 0;
  state.powers = { ...powers };
  state.evolutions = evolution ? { [evolution]: true } : {};
  if (effect) {
    const strength = SPECIAL_EFFECTS[effect].strengths[1];
    state.items.ring = { slot: 'ring', isRare: true, name: 'Test', bonuses: {}, effect, strength };
    recalculateTotals();
  }
}

/** Fights for a while without growing or dying. */
export function testPowers(options: PowerTestOptions) {
  startTest(options);
  const { state } = game;
  const { hero } = state;
  let healthLost = 0;
  for (let seconds = 0; seconds < TEST_SECONDS; seconds += TICK_SECONDS) {
    state.dialogActions = null;
    state.pendingLevelUps = 0;
    state.pendingItems = [];
    healthLost += state.totals.maxHealth - hero.health;
    hero.health = state.totals.maxHealth;
    crossMap(PLAYS_LIKE_A_PERSON);
    updateGame(TICK_SECONDS);
    updateEffects(TICK_SECONDS);
    camera.x = hero.x;
    camera.y = hero.y;
  }
  return {
    seconds: TEST_SECONDS,
    damageDealt: state.damageDealt,
    kills: state.kills,
    gold: state.gold,
    healthLost,
  };
}

export type PowerTest = ReturnType<typeof testPowers>;
