/** What defeating the boss for the first time unlocks. */
import { kill, passTime, startTestRun } from './helpers.ts';
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { ACTS, lastStageOf } from '../src/data/acts.ts';
import { evolutionHint, readyEvolutions } from '../src/game/evolutions.ts';
import { createSampleBuild, startPractice } from '../src/game/practice.ts';
import { finishRun } from '../src/game/run.ts';
import { dialogElement } from '../src/ui/dialog.ts';
import { openPauseScreen } from '../src/ui/pause.ts';

const bankModule = await import('../src/save/bank.ts');
const game = await import('../src/game/state.ts');

/** Walks into the arena and defeats the boss, phase by phase. */
function defeatBoss() {
  const { state } = game;
  const arena = state.map.arena!;
  state.hero.x = arena.x - 200;
  state.hero.y = arena.y;
  passTime(2);
  while (!state.bossFight!.isWon) {
    kill(state.bossFight!.boss!);
    passTime(1);
  }
}

describe('evolutions', () => {
  test('are a mystery until the first boss falls', () => {
    const run = startTestRun({ actsBeaten: 0 });
    run.powers = { bells: 5, chain: 1 };
    assert.deepEqual(readyEvolutions(), []);
    assert.equal(evolutionHint('bells'), '');
    assert.equal(evolutionHint('chain'), '');
    openPauseScreen();
    assert.match(dialogElement.innerHTML, /Defeat the Drowned Bellringer to learn/);
    assert.doesNotMatch(dialogElement.innerHTML, /Storm bells/);
  });

  test('unlock when he falls in a full run, and the result says so', () => {
    const run = startTestRun({ stage: lastStageOf(ACTS[0]), actsBeaten: 0 });
    defeatBoss();
    assert.equal(bankModule.bank.actsBeaten, 1);
    assert.equal(run.isFirstActWin, true);

    run.powers = { bells: 5, chain: 1 };
    assert.deepEqual(readyEvolutions(), ['bells']);
    finishRun('won');
    assert.match(dialogElement.innerHTML, /your powers can evolve/);
  });

  test('are only announced the first time', () => {
    const run = startTestRun({ stage: lastStageOf(ACTS[0]), actsBeaten: 1 });
    defeatBoss();
    assert.equal(run.isFirstActWin, false);
    finishRun('won');
    assert.doesNotMatch(dialogElement.innerHTML, /your powers can evolve/);
  });

  test('do not unlock in practice', () => {
    startTestRun({ actsBeaten: 0 });
    startPractice(createSampleBuild(true), true);
    game.state.dialogActions = null;
    assert.deepEqual(game.state.evolutions, {}, 'practice builds have none either');
    defeatBoss();
    assert.equal(bankModule.bank.actsBeaten, 0);
    finishRun('won');
    assert.match(dialogElement.innerHTML, /Practice does not unlock anything/);
    assert.doesNotMatch(dialogElement.innerHTML, /New: your powers can evolve/);
  });
});

test('the pause screen shows every recipe and how far the player is', () => {
  const run = startTestRun();
  run.powers = { bells: 3, chain: 2 };
  openPauseScreen();
  const html = dialogElement.innerHTML;
  for (const name of ['Storm bells', "Reaper's wheel", 'Comets', 'Glass winter']) {
    assert.ok(html.includes(name), name);
  }
  assert.match(html, /Rank 3 of 5/);
  assert.match(html, /Owned/);
});
