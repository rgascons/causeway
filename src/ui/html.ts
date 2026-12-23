/** Pieces of HTML shared by several dialogs. */
import type { Item, PowerId } from '../types/index.ts';
import { capitalize, keysOf } from '../core/utils.ts';
import { describeItem, ITEM_SLOTS } from '../data/items.ts';
import { POWERS } from '../data/powers.ts';
import { evolutionHint } from '../game/evolutions.ts';
import { freePowerSlots } from '../game/power-pool.ts';
import { currentAct, state } from '../game/state.ts';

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

interface ItemCardOptions {
  /** The key that chooses it. Without one, it is only there to be read. */
  action?: number;
  isChosen?: boolean;
}

/** A card that describes an item. */
export function itemCardHtml(
  item: Item,
  caption: string,
  { action, isChosen = false }: ItemCardOptions = {},
) {
  const classes = `card ${item.isRare ? 'yellow' : 'blue'} ${isChosen ? 'is-chosen' : ''}`;
  const [openingTag, closingTag] =
    action === undefined
      ? [`<div class="${classes}">`, '</div>']
      : [`<button class="${classes}" data-action="${action}">`, '</button>'];
  return `
    ${openingTag}
      ${ITEM_SLOTS[item.slot].icon}
      <span>${caption}</span>
      <strong>${item.name}</strong>
      <div>${describeItem(item).join('<br>')}</div>
    ${closingTag}`;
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

/** How many powers the player carries, in acts that have a limit. */
export function powerLimitText() {
  const { powerLimit } = currentAct();
  if (!powerLimit) {
    return '';
  }
  return freePowerSlots() > 0
    ? `You carry ${keysOf(state.powers).length} of ${powerLimit} powers.`
    : `You carry ${powerLimit} powers, which is the most you can, so only those are offered.`;
}

function nextRankCaption(id: PowerId) {
  const rank = state.powers[id] ?? 0;
  return rank ? `Rank ${rank} to ${rank + 1}` : 'New power';
}
