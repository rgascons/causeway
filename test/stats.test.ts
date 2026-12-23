/** The stats section of the pause screen. */
import { startTestRun } from './helpers.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { recalculateTotals } from '../src/game/totals.ts';
import { dialogElement } from '../src/ui/dialog.ts';
import { openPauseScreen } from '../src/ui/pause.ts';

/** The value shown for a stat, and whether it is marked as raised. */
function readStat(meaning: string) {
  const pattern = new RegExp(`<div class="([^"]*)">\\s*<dt>${meaning}</dt>\\s*<dd>([^<]*)</dd>`);
  const [, className, value] = dialogElement.innerHTML.match(pattern)!;
  return { value, isRaised: className === 'is-raised' };
}

test('shows what a new player starts with, and marks nothing as raised', () => {
  startTestRun();
  openPauseScreen();
  assert.deepEqual(readStat('Health'), { value: '100 / 100', isRaised: false });
  assert.deepEqual(readStat('Damage'), { value: '+0%', isRaised: false });
  assert.deepEqual(readStat('Double damage'), { value: '4%', isRaised: false });
  assert.deepEqual(readStat('Dodges'), { value: '1', isRaised: false });
  assert.doesNotMatch(dialogElement.innerHTML, /is-raised/);
});

test('adds up level-ups, items, permanent upgrades and the boon', () => {
  const run = startTestRun({ upgrades: { damage: 2, regeneration: 1, secondWind: 1 } });
  run.stats = { damage: 1, cooldown: 3, armor: 2, dodge: 1 };
  run.items.ring = {
    slot: 'ring',
    isRare: false,
    name: 'Test ring',
    bonuses: { damage: 10, cooldown: 5 },
    effect: 'spite',
    strength: 1,
  };
  run.route.boon = 'wrath';
  recalculateTotals();
  openPauseScreen();
  // two ranks of 15, one level-up of 6, an item with 10 and a boon of 30
  assert.deepEqual(readStat('Damage'), { value: '+76%', isRaised: true });
  assert.deepEqual(readStat('Recharge speed'), { value: '+20%', isRaised: true });
  assert.deepEqual(readStat('Less damage per hit'), { value: '2', isRaised: true });
  assert.deepEqual(readStat('Health per second'), { value: '0.75', isRaised: true });
  assert.deepEqual(readStat('Dodges'), { value: '2', isRaised: true });
  assert.deepEqual(readStat('Extra lives'), { value: '1', isRaised: true });
});

test('shows healing as halved under the Withering curse', () => {
  const run = startTestRun({ upgrades: { regeneration: 1 } });
  run.route.curse = 'wither';
  openPauseScreen();
  assert.equal(readStat('Health per second').value, '0.38');
});
