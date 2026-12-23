/** Classes, and choosing one before a run. */
import { setAddress } from './helpers.ts';
import assert from 'node:assert/strict';
import { beforeEach, describe, test, type TestContext } from 'node:test';
import { keysOf } from '../src/core/utils.ts';
import { CLASSES } from '../src/data/classes.ts';
import { MAX_POWER_RANK } from '../src/data/powers.ts';
import { powersOfAct } from '../src/game/power-pool.ts';
import { finishRun, startRun } from '../src/game/run.ts';
import { createSampleBuild, startPractice } from '../src/game/practice.ts';
import { TICK_SECONDS, updateGame } from '../src/game/update.ts';
import type { ClassId } from '../src/types/index.ts';
import { openNewRun } from '../src/ui/acts.ts';
import { openClassChoice } from '../src/ui/classes.ts';
import { acceptInputAfter, chooseAction, dialogElement } from '../src/ui/dialog.ts';
import { openStartScreen } from '../src/ui/start.ts';

const game = await import('../src/game/state.ts');
const bankModule = await import('../src/save/bank.ts');
const { canUnlockClass, createEmptyBank, isClassUnlocked, replaceBank, unlockClass } = bankModule;

const PAID_CLASSES: ClassId[] = ['reaper', 'winterling', 'ringer'];

function ownNothing(gold = 0) {
  replaceBank({ ...createEmptyBank(), gold });
}

/** Shows the start screen as if the page had this after its address, for one test. */
function openWithAddress(context: TestContext, search: string) {
  setAddress(context, search);
  openStartScreen();
}

function pressKey(key: string) {
  acceptInputAfter(-1);
  chooseAction(key);
}

describe('classes', () => {
  test('each begin with a different power', () => {
    const powers = keysOf(CLASSES).map((id) => CLASSES[id].startingPower);
    assert.equal(new Set(powers).size, powers.length);
  });

  for (const id of keysOf(CLASSES)) {
    test(`${CLASSES[id].name} runs begin with only its own power, and can be played`, () => {
      startRun(id);
      const { state } = game;
      assert.equal(state.classId, id);
      assert.equal(state.record.classId, id);
      assert.deepEqual(state.powers, { [CLASSES[id].startingPower]: 1 });

      state.startingPicks = 0;
      for (let tick = 0; tick < 60; tick++) {
        updateGame(TICK_SECONDS);
      }
      assert.ok(state.time > 0.9);
    });

    test(`${CLASSES[id].name} practice builds include its power`, () => {
      startPractice(createSampleBuild(true, id), true);
      assert.equal(game.state.classId, id);
      assert.ok(game.state.powers[CLASSES[id].startingPower]);
    });
  }
});

describe('unlocking', () => {
  test('only the Lamplighter is free', () => {
    ownNothing();
    assert.deepEqual(keysOf(CLASSES).filter(isClassUnlocked), ['lamplighter']);
  });

  test('costs the price once, and never twice', () => {
    ownNothing(1000);
    unlockClass('reaper');
    assert.equal(bankModule.bank.gold, 350);
    assert.equal(isClassUnlocked('reaper'), true);
    unlockClass('reaper');
    assert.equal(bankModule.bank.gold, 350);
  });

  test('needs enough gold', () => {
    ownNothing(949);
    assert.equal(canUnlockClass('ringer'), false);
    unlockClass('ringer');
    assert.equal(isClassUnlocked('ringer'), false);
    assert.equal(bankModule.bank.gold, 949);
    ownNothing(950);
    assert.equal(canUnlockClass('ringer'), true);
  });
});

describe('the class choice', () => {
  beforeEach(() => {
    replaceBank({ ...createEmptyBank(), unlockedClasses: [...PAID_CLASSES] });
    openStartScreen();
  });

  test('offers the Lamplighter first and the Ringer last', () => {
    assert.deepEqual(keysOf(CLASSES), ['lamplighter', 'reaper', 'winterling', 'ringer']);
  });

  test('opens before a run, and suggests the class that was played last', () => {
    pressKey('g');
    pressKey('4');
    assert.equal(game.state.classId, 'ringer');

    openNewRun();
    pressKey('g');
    assert.equal(game.state.classId, 'ringer');
  });

  test('comes before practice too', (context) => {
    openWithAddress(context, '?practice');
    pressKey('b');
    pressKey('3');
    assert.equal(game.state.classId, 'winterling');
    assert.equal(game.state.record.startedFrom, 'boss');
  });

  test('can be left without starting anything', () => {
    const begun: ClassId[] = [];
    openClassChoice((id) => begun.push(id));
    pressKey('x');
    assert.deepEqual(begun, []);
    assert.equal(game.state.openScreen, 'start');
  });

  test('a locked class is bought with one key press and played with the next', () => {
    ownNothing(700);
    const begun: ClassId[] = [];
    openClassChoice((id) => begun.push(id));

    pressKey('4');
    assert.deepEqual(begun, [], 'the Ringer is too expensive');

    pressKey('2');
    assert.deepEqual(begun, [], 'buying does not begin a run');
    assert.equal(isClassUnlocked('reaper'), true);
    assert.equal(game.state.openScreen, 'classes');

    pressKey('g');
    assert.deepEqual(begun, ['reaper'], 'and suggests the new class');
  });
});

describe('practice', () => {
  test('is only on the start screen when the address asks for it', (context) => {
    openStartScreen();
    assert.doesNotMatch(dialogElement.innerHTML, /Fight the Bellringer/);
    pressKey('b');
    assert.equal(game.state.openScreen, 'start', 'its keys do nothing either');

    openWithAddress(context, '?practice');
    assert.match(dialogElement.innerHTML, /Fight the Bellringer/);
  });

  for (const { act, key, evolutionCount } of [
    { act: 1, key: 'x', evolutionCount: 4 },
    { act: 2, key: 'z', evolutionCount: 7 },
  ]) {
    test(`has a busted build with everything act ${act} has`, (context) => {
      ownNothing(100);
      openWithAddress(context, '?practice');
      pressKey(key);
      pressKey('1');
      const { state } = game;
      assert.equal(state.act, act);
      assert.deepEqual(Object.keys(state.powers).sort(), powersOfAct(act).sort());
      assert.equal(Object.keys(state.evolutions).length, evolutionCount);
    });
  }

  test('has busted builds at full strength, which earn no gold', (context) => {
    ownNothing(100);
    openWithAddress(context, '?practice');
    pressKey('x');
    pressKey('1');
    const { state } = game;
    assert.equal(state.record.startedFrom, 'busted');
    assert.ok(Object.values(state.powers).every((rank) => rank === MAX_POWER_RANK));
    assert.equal(state.hero.health, state.totals.maxHealth);

    state.gold = 5000;
    finishRun('quit');
    assert.equal(bankModule.bank.gold, 100);
  });
});
