/**
 * The bank: gold brought back from runs, and the permanent upgrades it bought.
 *
 * It is stored in one document, `save/bank`. The stored copy is never written before it has been
 * read, so a page that cannot reach its store can never replace a player's progress.
 */
import type { Bank, UpgradeId } from '../types/index.ts';
import { keysOf } from '../core/utils.ts';
import { UPGRADES, upgradeRankPrice } from '../data/upgrades.ts';
import { state } from '../game/state.ts';
import { openStartScreen } from '../ui/start.ts';
import { openUpgradeScreen } from '../ui/upgrades.ts';
import { store } from './store.ts';

const RETRY_MILLISECONDS = 3000;

/** The names upgrades have in stored documents. Never change these: existing saves use them. */
const STORED_UPGRADE_NAMES: Record<UpgradeId, string> = {
  damage: 'dmg',
  health: 'hp',
  cooldown: 'cd',
  area: 'area',
  speed: 'spd',
  regeneration: 'regen',
  gold: 'gold',
  xp: 'xp',
  headStart: 'head',
  secondWind: 'wind',
};

/** The bank as it is stored. */
interface StoredBank {
  gold: number;
  /** Upgrade ranks, by stored name. */
  up: Record<string, number>;
  /** Id of the last payment collected. */
  got: string;
  /** When it was saved, in milliseconds. */
  at: number;
}

/** Gold to be added once, left in `save/owed` by whoever runs the game. */
interface StoredPayment {
  id: string;
  gold: number;
}

export let bank: Bank = { gold: 0, upgrades: {} };

/** Whether the stored bank has been read. Until then nothing may be bought or saved. */
export let isBankLoaded = false;

/** Whether the last attempt to save failed. */
export let hasBankSaveFailed = false;

let isSaving = false;
let shouldSaveAgain = false;

/** Replaces the bank on this page without saving it. For tests and bots. */
export function replaceBank(newBank: Bank) {
  bank = newBank;
}

/** The price of the next rank of an upgrade. */
export function nextRankPrice(id: UpgradeId) {
  return upgradeRankPrice(id, (bank.upgrades[id] ?? 0) + 1);
}

/** What all owned ranks of an upgrade cost together, which is also what a refund pays. */
export function pricePaidFor(id: UpgradeId) {
  let total = 0;
  for (let rank = bank.upgrades[id] ?? 0; rank > 0; rank--) {
    total += upgradeRankPrice(id, rank);
  }
  return total;
}

function toNumber(value: unknown) {
  return Number(value) || 0;
}

/** Adds what is stored to anything already earned on this page. */
function mergeStoredBank(stored: Partial<StoredBank>, payment: Partial<StoredPayment>) {
  bank.gold += toNumber(stored.gold);
  for (const id of keysOf(UPGRADES)) {
    const storedRank = toNumber(stored.up?.[STORED_UPGRADE_NAMES[id]]);
    const rank = Math.max(bank.upgrades[id] ?? 0, Math.min(UPGRADES[id].maxRank, storedRank));
    if (rank > 0) {
      bank.upgrades[id] = rank;
    }
  }
  bank.lastPaymentId = String(stored.got ?? '');
  if (payment.id && payment.id !== bank.lastPaymentId) {
    bank.gold += toNumber(payment.gold);
    bank.lastPaymentId = String(payment.id);
  }
}

function toStoredBank(): StoredBank {
  const ranks: Record<string, number> = {};
  for (const id of keysOf(bank.upgrades)) {
    ranks[STORED_UPGRADE_NAMES[id]] = bank.upgrades[id]!;
  }
  return { gold: bank.gold, up: ranks, got: bank.lastPaymentId ?? '', at: Date.now() };
}

/** Shows the loaded gold if a screen that mentions it is already open. */
function refreshOpenScreen() {
  if (state.openScreen === 'start') {
    openStartScreen();
  } else if (state.openScreen === 'upgrades') {
    openUpgradeScreen();
  }
}

/** Reads the stored bank, and keeps trying until that succeeds. */
export async function loadBank() {
  if (!store || isBankLoaded) {
    return;
  }
  try {
    const storedBank = await store.doc('save/bank').get();
    const storedPayment = await store.doc('save/owed').get();
    if (storedBank.metadata?.fromCache || storedPayment.metadata?.fromCache) {
      throw new Error('Only a cached copy of the bank is available');
    }
    const stored = (storedBank.exists ? storedBank.data() : {}) as Partial<StoredBank>;
    mergeStoredBank(
      stored,
      (storedPayment.exists ? storedPayment.data() : {}) as Partial<StoredPayment>,
    );
    isBankLoaded = true;
    if (!storedBank.exists || bank.gold !== stored.gold) {
      void saveBank();
    }
    refreshOpenScreen();
  } catch {
    setTimeout(loadBank, RETRY_MILLISECONDS);
  }
}

/** Saves the bank. A save asked for while another is running happens right after it. */
export async function saveBank(): Promise<void> {
  if (!store || !isBankLoaded) {
    return;
  }
  if (isSaving) {
    shouldSaveAgain = true;
    return;
  }
  isSaving = true;
  try {
    await store.doc('save/bank').set(toStoredBank());
    hasBankSaveFailed = false;
  } catch {
    hasBankSaveFailed = true;
  }
  isSaving = false;
  if (shouldSaveAgain) {
    shouldSaveAgain = false;
    await saveBank();
  }
}
