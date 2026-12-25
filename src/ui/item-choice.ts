/** The choice between a new item and the one already worn in its slot. */
import type { Item } from '../types/index.ts';
import { equipItem } from '../game/loot.ts';
import { state } from '../game/state.ts';
import { logEvent, summarizeItem } from '../save/log.ts';
import { openDialog } from './dialog.ts';
import { buttonHtml, itemCardHtml, keyHint } from './html.ts';

const SALVAGE_GOLD = { blue: 12, yellow: 25 };

/** Asks whether to wear the item. `onDone` runs after either answer. */
export function openItemChoice(item: Item, onDone: () => void = () => {}) {
  const wornItem = state.items[item.slot]!;
  const salvageGold = item.isRare ? SALVAGE_GOLD.yellow : SALVAGE_GOLD.blue;

  const equip = () => {
    logEvent('item', {
      ...summarizeItem(item),
      action: 'equip',
      replaced: summarizeItem(wornItem),
    });
    equipItem(item);
    onDone();
  };
  const salvage = () => {
    logEvent('item', { ...summarizeItem(item), action: 'salvage', kept: summarizeItem(wornItem) });
    state.gold += salvageGold;
    onDone();
  };

  openDialog(
    `<h2>New ${item.slot}</h2>
    <div class="cards">${itemCardHtml(wornItem, 'Wearing')}${itemCardHtml(item, 'Found')}</div>
    ${buttonHtml('e', `Equip${keyHint('E')}`)}
    ${buttonHtml('q', `Salvage for ${salvageGold} gold${keyHint('Q')}`, { isSecondary: true })}`,
    { e: equip, q: salvage },
  );
}
