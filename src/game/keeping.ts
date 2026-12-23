/**
 * Keeping an item: who has beaten the Foreman may take one item from a lost run into the next. An
 * item can be kept only once, so none stays forever.
 */
import type { Item } from '../types/index.ts';
import { bank, saveBank } from '../save/bank.ts';
import { logEvent, summarizeItem } from '../save/log.ts';
import { equipItem } from './loot.ts';
import { state } from './state.ts';

/** Defeating the boss of this act unlocks it. */
export const ITEM_KEEPING_ACT = 2;

/** The items the player may choose from after losing this run. */
export function keepableItems(): Item[] {
  const isFullRun = state.record.startedFrom === 'start';
  if (bank.actsBeaten < ITEM_KEEPING_ACT || !isFullRun || state.record.result === 'won') {
    return [];
  }
  return Object.values(state.items).filter((item) => !item.wasKept);
}

/** Sets an item aside for the next run, in place of any chosen before. */
export function keepItem(item: Item) {
  bank.keptItem = item;
  void saveBank();
}

/** Puts on the item that was kept. This uses it up, even if the run ends right away. */
export function wearKeptItem() {
  const { keptItem } = bank;
  if (!keptItem) {
    return;
  }
  bank.keptItem = undefined;
  void saveBank();
  equipItem({ ...keptItem, wasKept: true });
  state.hero.health = state.totals.maxHealth;
  logEvent('item', { ...summarizeItem(keptItem), action: 'kept' });
}
