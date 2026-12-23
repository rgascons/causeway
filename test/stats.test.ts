/** The stats section of the pause screen. */
import { startTestRun } from './helpers.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getElement } from '../src/core/dom.ts';
import { damageHero } from '../src/game/combat.ts';
import { toGameSeconds } from '../src/game/effects.ts';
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

test('shows a second wind as used once it has saved the player', () => {
  const run = startTestRun({ upgrades: { secondWind: 1 } });
  openPauseScreen();
  assert.deepEqual(readStat('Extra lives'), { value: '1', isRaised: true });

  run.dialogActions = null;
  damageHero(9999, 'test');
  assert.equal(run.isOver, false);
  openPauseScreen();
  assert.deepEqual(readStat('Extra lives'), { value: 'Used', isRaised: false });
});

test('a second wind slows the game down for a moment, and tells the player what happened', () => {
  const run = startTestRun({ upgrades: { secondWind: 1 } });
  assert.equal(toGameSeconds(0.1), 0.1, 'normal speed');
  damageHero(9999, 'test');
  assert.match(getElement('#message').innerHTML, /You died, and got back up/);

  let realSeconds = 0;
  while (toGameSeconds(0.1) < 0.1) {
    realSeconds += 0.1;
  }
  assert.ok(realSeconds > 0.9 && realSeconds < 1.4, `slow for ${realSeconds} seconds`);
  assert.ok(run.slowMotionSeconds <= 0);
});
