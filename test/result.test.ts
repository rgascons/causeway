/** The screen at the end of a run. */
import { setAddress, startTestRun } from './helpers.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createBustedBuild, createSampleBuild, startPractice } from '../src/game/practice.ts';
import { finishRun } from '../src/game/run.ts';
import { dialogElement } from '../src/ui/dialog.ts';
import { openPauseScreen } from '../src/ui/pause.ts';

const game = await import('../src/game/state.ts');
const bankModule = await import('../src/save/bank.ts');

const TUNING_NUMBERS = /Quiet time|Kills per second|Longest wait|recorded/;

test('an ordinary run ends with what matters to the player', () => {
  const run = startTestRun();
  run.gold = 300;
  finishRun('died');
  const html = dialogElement.innerHTML;
  assert.match(html, /You fell/);
  assert.match(html, /150 gold brought back/);
  assert.match(html, /Final level/);
  assert.doesNotMatch(html, TUNING_NUMBERS);
});

test('practice mode adds the numbers for tuning', (context) => {
  setAddress(context, '?practice');
  startTestRun();
  finishRun('died');
  assert.match(dialogElement.innerHTML, /Quiet time/);
  assert.match(dialogElement.innerHTML, /recorded/);
});

test('practice earns no gold, whatever the build and the result', () => {
  for (const { build, atBoss } of [
    { build: createSampleBuild(), atBoss: false },
    { build: createSampleBuild(true), atBoss: true },
    { build: createBustedBuild(), atBoss: true },
  ]) {
    startTestRun();
    bankModule.bank.gold = 100;
    startPractice(build, atBoss);
    openPauseScreen();
    assert.match(dialogElement.innerHTML, /End practice/);
    game.state.gold += 5000;
    finishRun(atBoss ? 'died' : 'quit');
    assert.equal(bankModule.bank.gold, 100);
    assert.match(dialogElement.innerHTML, /Practice earns no gold/);
    assert.doesNotMatch(dialogElement.innerHTML, /all of it|gold brought back<\/b>|to spend/);
  }
});
