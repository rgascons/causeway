/** Menus name the keys on a computer, and never on a touch screen. */
import { startTestRun } from './helpers.ts';
import assert from 'node:assert/strict';
import { afterEach, describe, test } from 'node:test';
import { makeItem } from '../src/game/items.ts';
import { state } from '../src/game/state.ts';
import { replaceBank, createEmptyBank } from '../src/save/bank.ts';
import { openNewRun } from '../src/ui/acts.ts';
import { openClassChoice } from '../src/ui/classes.ts';
import { acceptInputAfter, chooseAction, dialogElement } from '../src/ui/dialog.ts';
import { openHelpScreen } from '../src/ui/help.ts';
import { openItemChoice } from '../src/ui/item-choice.ts';
import { openLevelUp } from '../src/ui/levelup.ts';
import { openPauseScreen } from '../src/ui/pause.ts';
import { openResultScreen } from '../src/ui/result.ts';
import { openRouteChoice } from '../src/ui/routes.ts';
import { openShop } from '../src/ui/shop.ts';
import { openStartScreen } from '../src/ui/start.ts';
import { openUpgradeScreen } from '../src/ui/upgrades.ts';

function openLevelUpTo(level: number) {
  state.level = level;
  state.pendingLevelUps = 1;
  state.hero.health = 1; // so that healing is offered as well
  openLevelUp();
}

function wearItems() {
  state.items.weapon = makeItem(true, 'weapon');
  state.items.armor = makeItem(true, 'armor');
}

const SCREENS: Record<string, () => void> = {
  start: openStartScreen,
  help: () => openHelpScreen(openStartScreen),
  acts: openNewRun,
  classes: () => openClassChoice(() => {}, { isFullRun: true }),
  upgrades: openUpgradeScreen,
  'a new power': () => openLevelUpTo(2),
  'a new stat': () => openLevelUpTo(3),
  routes: () => openRouteChoice(1),
  store: openShop,
  'a new item': () => openItemChoice(makeItem(true, 'weapon')),
  pause: openPauseScreen,
  result: () => openResultScreen('died', 10, 10, Promise.resolve(true)),
};

const KEY_NAMES = /\((?:Enter|[A-Z]|\d)\)|\bpress\b|WASD|arrow keys|\bSpace\b|\bClick\b/;

function pretendTouchScreen() {
  Object.assign(globalThis, {
    matchMedia: (query: string) => ({ matches: query === '(pointer: coarse)' }),
  });
}

function openScreen(open: () => void) {
  startTestRun();
  replaceBank({ ...createEmptyBank(), gold: 5000, actsBeaten: 2 });
  state.gold = 5000;
  wearItems();
  open();
  return dialogElement.innerHTML;
}

afterEach(() => Reflect.deleteProperty(globalThis, 'matchMedia'));

describe('menus', () => {
  for (const [name, open] of Object.entries(SCREENS)) {
    test(`name keys only on a computer: ${name}`, () => {
      assert.match(openScreen(open), KEY_NAMES);
      pretendTouchScreen();
      assert.doesNotMatch(openScreen(open), KEY_NAMES);
    });
  }
});

describe('the help screen', () => {
  test('explains evolutions only once they are unlocked', () => {
    for (const actsBeaten of [0, 1]) {
      startTestRun({ actsBeaten });
      openHelpScreen(openStartScreen);
      assert.match(dialogElement.innerHTML, /<dt>Powers/);
      assert.equal(/evol/i.test(dialogElement.innerHTML), actsBeaten === 1);
    }
  });

  for (const [name, open, title] of [
    ['start', openStartScreen, /<h1>Causeway/],
    ['pause', openPauseScreen, /<h2>Paused/],
  ] as const) {
    test(`leads back to the ${name} screen`, () => {
      openScreen(open);
      for (const [key, expected] of [
        ['h', /<h2>How to play/],
        ['p', title],
      ] as const) {
        acceptInputAfter(-1);
        chooseAction(key);
        assert.match(dialogElement.innerHTML, expected);
      }
    });
  }
});
