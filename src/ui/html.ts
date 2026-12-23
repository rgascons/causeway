/** Pieces of HTML shared by several dialogs. */
import type { Item, PowerId } from '../types/index.ts';
import { capitalize } from '../core/utils.ts';
import { describeItem, ITEM_SLOTS } from '../data/items.ts';
import { POWERS } from '../data/powers.ts';
import { evolutionHint } from '../game/evolutions.ts';
import { state } from '../game/state.ts';

interface ButtonOptions {
  /** A quieter button, for anything but the main action. */
  isSecondary?: boolean;
  isDisabled?: boolean;
}

/** A button that does the dialog's action with the given key. */
export function buttonHtml(action: string | number, label: string, options: ButtonOptions = {}) {
  const classes = options.isSecondary ? 'button secondary' : 'button';
  const disabled = options.isDisabled ? 'disabled' : '';
  return `<button class="${classes}" data-action="${action}" ${disabled}>${label}</button>`;
}

/** One HTML string for a whole list. */
export function joinHtml<T>(items: readonly T[], toHtml: (item: T, index: number) => string) {
  return items.map(toHtml).join('');
}

/** A card that describes an item. */
export function itemCardHtml(item: Item, caption: string) {
  return `
    <div class="card ${item.isRare ? 'yellow' : 'blue'}">
      ${ITEM_SLOTS[item.slot].icon}
      <span>${caption}</span>
      <strong>${item.name}</strong>
      <div>${describeItem(item).join('<br>')}</div>
    </div>`;
}

/** Cards for everything the player wears. */
export function wornItemsHtml() {
  return joinHtml(Object.values(state.items), (item) => itemCardHtml(item, capitalize(item.slot)));
}

/** What a power's card says: its name, the rank it would reach, and what that brings. */
export function powerCardContentHtml(id: PowerId, rankCaption = nextRankCaption(id)) {
  const power = POWERS[id];
  const rank = state.powers[id] ?? 0;
  const hint = evolutionHint(id);
  return `
    ${power.icon}
    <strong>${power.name}</strong>
    <span>${rankCaption}</span>
    <div>${rank ? power.rankText(rank + 1) : power.firstText}</div>
    ${hint ? `<em class="hint">${hint}</em>` : ''}`;
}

function nextRankCaption(id: PowerId) {
  const rank = state.powers[id] ?? 0;
  return rank ? `Rank ${rank} to ${rank + 1}` : 'New power';
}
