/** The screen at the end of a run. */
import { setAddress, startTestRun } from './helpers.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createBustedBuild, startPractice } from '../src/game/practice.ts';
import { finishRun } from '../src/game/run.ts';
import { dialogElement } from '../src/ui/dialog.ts';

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

test('a busted build does not claim that it banked gold', () => {
  startTestRun();
  startPractice(createBustedBuild(), true);
  finishRun('quit');
  assert.match(dialogElement.innerHTML, /earns no gold/);
  assert.doesNotMatch(dialogElement.innerHTML, /all of it|gold brought back<\/b>/);
});
