/** Banked gold and permanent upgrades. A mistake here costs players real progress. */
import './helpers.ts';
import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import { keysOf } from '../src/core/utils.ts';
import { upgradeRankPrice, UPGRADES } from '../src/data/upgrades.ts';
import { createSampleBuild, startPractice } from '../src/game/practice.ts';
import { startFullRun, startRun } from '../src/game/run.ts';
import type { Store } from '../src/types/index.ts';
import { openNewRun } from '../src/ui/acts.ts';
import { acceptInputAfter, chooseAction, dialogElement } from '../src/ui/dialog.ts';
import { openUpgradeScreen } from '../src/ui/upgrades.ts';

const bankModule = await import('../src/save/bank.ts');
const { setStore } = await import('../src/save/store.ts');
const { createEmptyBank, loadBank, nextRankPrice, replaceBank, saveBank, unlockClass } = bankModule;

type Documents = Record<string, Record<string, unknown>>;

/** A store that keeps its documents in memory. */
function createMemoryStore(documents: Documents = {}) {
  const writtenPaths: string[] = [];
  const store: Store = {
    kind: 'files',
    doc: (path) => ({
      get: async () => ({ exists: path in documents, data: () => documents[path] }),
      set: async (data) => {
        documents[path] = structuredClone(data) as Record<string, unknown>;
        writtenPaths.push(path);
      },
    }),
  };
  return { store, documents, writtenPaths };
}

beforeEach(() => replaceBank(createEmptyBank()));

describe('prices', () => {
  test('ranks cost 1, 3, 6, 10 and 15 times the first', () => {
    const prices = [1, 2, 3, 4, 5].map((rank) => upgradeRankPrice('damage', rank));
    const multiples = prices.map((price) => price / UPGRADES.damage.basePrice);
    assert.deepEqual(multiples, [1, 3, 6, 10, 15]);
  });

  test('the whole shop costs 51,000 gold', () => {
    let total = 0;
    for (const id of keysOf(UPGRADES)) {
      for (let rank = 1; rank <= UPGRADES[id].maxRank; rank++) {
        total += upgradeRankPrice(id, rank);
      }
    }
    assert.equal(total, 51000);
  });

  test('the next rank is priced by how many the player has', () => {
    assert.equal(nextRankPrice('health'), upgradeRankPrice('health', 1));
    bankModule.bank.upgrades.health = 3;
    assert.equal(nextRankPrice('health'), upgradeRankPrice('health', 4));
  });

  test('no rank costs more than a single won run brings back', () => {
    for (const id of keysOf(UPGRADES)) {
      assert.ok(upgradeRankPrice(id, UPGRADES[id].maxRank) <= 4000, id);
    }
  });
});

describe('gold that was not spent', () => {
  test('cannot be parked in upgrades, because they are final', () => {
    replaceBank({ ...createEmptyBank(), upgrades: { damage: 3, health: 2 } });
    openUpgradeScreen();
    assert.doesNotMatch(dialogElement.innerHTML, /refund/i);
    acceptInputAfter(-1);
    chooseAction('z');
    assert.equal(bankModule.bank.gold, 0);
    assert.deepEqual(bankModule.bank.upgrades, { damage: 3, health: 2 });
  });

  test('is lost when a full run begins, but not in practice or behind the start screen', () => {
    const { bank } = bankModule;
    bank.gold = 800;
    startRun();
    startPractice(createSampleBuild());
    assert.equal(bank.gold, 800);
    startFullRun('lamplighter', 1);
    assert.equal(bank.gold, 0);
  });

  test('comes with a warning before that, and a way to spend it', () => {
    bankModule.bank.gold = 800;
    openNewRun();
    assert.match(dialogElement.innerHTML, /You still have 800 gold to spend/);
    acceptInputAfter(-1);
    chooseAction('u');
    assert.match(dialogElement.innerHTML, /Permanent upgrades/);

    bankModule.bank.gold = 30;
    openNewRun();
    assert.match(dialogElement.innerHTML, /buys nothing more/);
    bankModule.bank.gold = 0;
    openNewRun();
    assert.doesNotMatch(dialogElement.innerHTML, /lost when the run begins/);
  });
});

// The stored bank is only read once per page, so these share one page and run in this order.
describe('loading and saving', () => {
  test('nothing is written before the stored bank has been read', async () => {
    const { store, writtenPaths } = createMemoryStore({ 'save/bank': { gold: 500, up: {} } });
    setStore(store);
    await saveBank();
    assert.deepEqual(writtenPaths, []);
  });

  test('no gold can be spent before that either', () => {
    bankModule.bank.gold = 5000;
    unlockClass('reaper');
    assert.equal(bankModule.isClassUnlocked('reaper'), false);
    assert.equal(bankModule.bank.gold, 5000);
  });

  test('a bank that cannot be read is left alone', async () => {
    let hasWritten = false;
    setStore({
      kind: 'files',
      doc: () => ({
        get: () => Promise.reject(new Error('offline')),
        set: async () => {
          hasWritten = true;
        },
      }),
    });
    await loadBank();
    await saveBank();
    assert.equal(hasWritten, false);
    assert.equal(bankModule.isBankLoaded, false);
  });

  test('loads everything by its stored name, up to its maximum, and adds gold owed', async () => {
    // these short names are in everyone's saves, so this list must never change
    const storedRanks = {
      dmg: 1,
      hp: 99,
      cd: 2,
      area: 1,
      spd: 1,
      regen: 3,
      gold: 1,
      xp: 2,
      head: 1,
      wind: 1,
    };
    const { store } = createMemoryStore({
      'save/bank': {
        gold: 500,
        up: storedRanks,
        // the free one and an unknown one change nothing
        classes: ['reaper', 'winterling', 'ringer', 'lamplighter', 'jester'],
        acts: 1,
        got: '',
      },
      'save/owed': { id: 'refund-1', gold: 40 },
    });
    setStore(store);
    await loadBank();

    const { bank, isBankLoaded } = bankModule;
    assert.equal(isBankLoaded, true);
    assert.equal(bank.gold, 540);
    assert.deepEqual(bank.upgrades, {
      damage: 1,
      health: UPGRADES.health.maxRank,
      cooldown: 2,
      area: 1,
      speed: 1,
      regeneration: 3,
      gold: 1,
      xp: 2,
      headStart: 1,
      secondWind: 1,
    });
    assert.deepEqual(bank.unlockedClasses, ['reaper', 'winterling', 'ringer']);
    assert.equal(bank.actsBeaten, 1);
    assert.equal(bank.lastPaymentId, 'refund-1', 'remembers the payment, so it is paid once');

    await loadBank();
    assert.equal(bank.gold, 540, 'loading again adds nothing');
  });

  test('saves everything under their stored names', async () => {
    const { store, documents } = createMemoryStore();
    setStore(store);
    replaceBank({
      gold: 7,
      upgrades: { damage: 2, secondWind: 1 },
      unlockedClasses: ['reaper'],
      actsBeaten: 1,
      lastPaymentId: 'refund-1',
    });
    await saveBank();
    const { at, ...saved } = documents['save/bank'];
    assert.deepEqual(saved, {
      gold: 7,
      up: { dmg: 2, wind: 1 },
      classes: ['reaper'],
      acts: 1,
      got: 'refund-1',
    });
    assert.equal(typeof at, 'number');
  });

  test('a save made during another save is not lost', async () => {
    const { store, documents } = createMemoryStore();
    setStore(store);
    bankModule.bank.gold = 1;
    const firstSave = saveBank();
    bankModule.bank.gold = 2;
    await Promise.all([firstSave, saveBank()]);
    assert.equal(documents['save/bank'].gold, 2);
  });
});
