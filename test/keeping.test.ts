/** Keeping an item for the next run, and the item effects of act 2. */
import { kill, passTime, repeat, startTestRun, withFixedRandom } from './helpers.ts';
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { spawnEnemy } from '../src/enemies/spawn.ts';
import { damageEnemy, damageHero } from '../src/game/combat.ts';
import { startDodge } from '../src/game/dodge.ts';
import { makeItem } from '../src/game/items.ts';
import { finishRun, startFullRun, startRun } from '../src/game/run.ts';
import { state } from '../src/game/state.ts';
import { recalculateTotals } from '../src/game/totals.ts';
import type { Item, SpecialId, Store } from '../src/types/index.ts';
import { openNewRun } from '../src/ui/acts.ts';
import { acceptInputAfter, chooseAction, dialogElement } from '../src/ui/dialog.ts';

const bankModule = await import('../src/save/bank.ts');
const { setStore } = await import('../src/save/store.ts');

function createItem(details: Partial<Item> = {}): Item {
  return {
    slot: 'ring',
    isRare: true,
    name: 'Volatile seal',
    bonuses: { damage: 13, health: 20 },
    effect: 'volatile',
    strength: 26,
    ...details,
  };
}

const COAT = createItem({ slot: 'armor', name: 'Plated coat', effect: 'plated', strength: 8 });

function press(key: string) {
  acceptInputAfter(-1);
  chooseAction(key);
}

/** Loses a run in which the player wore these. */
function loseRunWith(items: Item[], actsBeaten = 2) {
  const run = startTestRun({ actsBeaten });
  items.forEach((item) => {
    run.items[item.slot] = item;
  });
  finishRun('died');
}

describe('keeping an item', () => {
  test('is only possible after beating the Foreman', () => {
    loseRunWith([createItem()], 1);
    assert.doesNotMatch(dialogElement.innerHTML, /Keep one item/);
    loseRunWith([createItem()]);
    assert.match(dialogElement.innerHTML, /Keep one item/);
  });

  test('puts it on at the start of the next run, and only of that one', () => {
    loseRunWith([createItem(), COAT]);
    press('1');
    press('2'); // changed their mind
    assert.equal(bankModule.bank.keptItem, COAT);
    assert.match(dialogElement.innerHTML, /Kept for your next run/);

    startFullRun('lamplighter', 2);
    assert.equal(state.items.armor?.name, 'Plated coat');
    assert.equal(state.items.ring, undefined);
    assert.equal(state.totals.plated, 8);
    assert.equal(state.hero.health, state.totals.maxHealth);
    assert.equal(bankModule.bank.keptItem, undefined);

    startFullRun('lamplighter', 2);
    assert.deepEqual(state.items, {});
  });

  test('works only once for each item', () => {
    loseRunWith([COAT]);
    press('1');
    startFullRun('lamplighter', 2);
    state.items.ring = createItem();
    finishRun('died');
    assert.match(dialogElement.innerHTML, /Volatile seal/);
    assert.doesNotMatch(dialogElement.innerHTML, /Plated coat/);
  });

  test('is not offered after a win or in practice', () => {
    const run = startTestRun({ actsBeaten: 2 });
    run.items.ring = createItem();
    run.record.startedFrom = 'boss';
    finishRun('died');
    assert.doesNotMatch(dialogElement.innerHTML, /Keep one item/);
  });

  test('is not used up by the run that waits behind the start screen, or by practice', () => {
    loseRunWith([COAT]);
    press('1');
    startRun();
    assert.equal(bankModule.bank.keptItem, COAT);
    openNewRun();
    assert.match(dialogElement.innerHTML, /You begin with the item you kept: .*Plated coat/);
  });
});

test('a kept item is stored, and a damaged one is left out', async () => {
  const documents: Record<string, unknown> = {
    'save/bank': { gold: 5, up: {}, acts: 2, kept: { ...COAT, bonuses: { armor: 2, luck: 9 } } },
  };
  const store: Store = {
    kind: 'files',
    doc: (path) => ({
      get: async () => ({ exists: path in documents, data: () => documents[path] }),
      set: async (data) => {
        documents[path] = structuredClone(data);
      },
    }),
  };
  setStore(store);
  bankModule.replaceBank(bankModule.createEmptyBank());
  await bankModule.loadBank();
  const loaded = bankModule.bank.keptItem!;
  assert.deepEqual(loaded, { ...COAT, bonuses: { armor: 2 } }, 'without the unknown bonus');

  bankModule.bank.keptItem = createItem();
  await bankModule.saveBank();
  assert.deepEqual((documents['save/bank'] as { kept: Item }).kept, createItem());
  bankModule.bank.keptItem = undefined;
  await bankModule.saveBank();
  assert.ok(!('kept' in (documents['save/bank'] as object)));
  setStore(null);
});

/** A run in the mines without powers, in which the player wears an item with this effect. */
function startWearing(effect: SpecialId, strength: number) {
  const run = startTestRun({ act: 2 });
  run.powers = {};
  run.reserves = 0;
  run.roamingPacksLeft = 0;
  run.items.ring = createItem({ effect, strength, bonuses: {} });
  recalculateTotals();
  run.totals.criticalChance = 0;
  return run;
}

describe('the effects of act 2', () => {
  const NEW_EFFECTS = ['ruthless', 'blastproof', 'collapsing', 'gilded', 'plated'];

  test('are not found in act 1', () => {
    const effectsIn = (act: number) => {
      startTestRun({ act });
      return new Set<string>(repeat(500, () => makeItem(true).effect));
    };
    const [first, second] = [effectsIn(1), effectsIn(2)];
    for (const effect of NEW_EFFECTS) {
      assert.ok(!first.has(effect), `${effect} in act 1`);
      assert.ok(second.has(effect), `no ${effect} in act 2`);
    }
  });

  test('Ruthless: stunned monsters take more damage', () => {
    startWearing('ruthless', 0.6);
    const enemy = spawnEnemy('brute', 100, 0, { health: 1000 });
    withFixedRandom(0.5, () => damageEnemy(enemy, 10));
    assert.equal(Math.round(enemy.health), 990);
    enemy.stunSeconds = 1;
    withFixedRandom(0.5, () => damageEnemy(enemy, 10));
    assert.equal(Math.round(enemy.health), 974);
  });

  test('Ruthless: monsters that miss are stuck for twice as long', () => {
    const stuckFor = (strength: number) => {
      const run = startWearing('ruthless', strength);
      const runner = spawnEnemy('runner', 150, 0, { abilityCooldown: 0 });
      passTime(0.1);
      assert.ok(runner.leap);
      run.hero.x = -300; // out of its way
      while (runner.leap) {
        passTime(1 / 60);
      }
      return runner.stunSeconds;
    };
    assert.ok(Math.abs(stuckFor(1) / stuckFor(0) - 2) < 0.1);
  });

  test('Blastproof: powder does not hurt the player, but monsters even more', () => {
    const lossesWith = (strength: number) => {
      const run = startWearing('blastproof', strength);
      const target = spawnEnemy('brute', 70, 60, { speed: 0, health: 1e6, abilityCooldown: 1e6 });
      spawnEnemy('powderCarrier', 200, 0, { abilityCooldown: 0 });
      passTime(1.6);
      return { hits: run.hitsTaken['powder blast'], damage: 1e6 - target.health };
    };
    const without = lossesWith(0);
    const withItem = lossesWith(1);
    assert.equal(without.hits, 1);
    assert.equal(withItem.hits, undefined);
    assert.ok(Math.abs(withItem.damage / without.damage - 2) < 0.05);
  });

  test('Collapsing: a dodge hurts and stuns whoever stood close', () => {
    startWearing('collapsing', 85);
    const enemy = spawnEnemy('brute', 60, 0, { speed: 0, health: 1000, abilityCooldown: 1e6 });
    assert.ok(startDodge());
    passTime(0.35);
    assert.ok(enemy.health < 1000);
    assert.ok(enemy.stunSeconds > 0);
  });

  test('Gilded: ordinary monsters drop gold now and then', () => {
    const run = startWearing('gilded', 0.08);
    repeat(500, () => kill(spawnEnemy('grunt', 500, 0)));
    const coins = run.drops.filter(({ kind }) => kind === 'gold').length;
    assert.ok(coins > 20 && coins < 65, `${coins} of 500`);
  });

  test('Plated: blocks one hit completely, and then again after a while', () => {
    const run = startWearing('plated', 8);
    const isHurt = () => {
      run.hero.invulnerableSeconds = 0;
      return damageHero(10, 'test');
    };
    assert.deepEqual([isHurt(), isHurt()], [false, true]);
    passTime(8.1);
    assert.deepEqual([isHurt(), isHurt()], [false, true]);
  });
});
