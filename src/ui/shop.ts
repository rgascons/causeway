/** The camp store: one power per visit, and gambling on unknown items. */
import type { Actions, Item, PowerOffer, SlotId } from '../types/index.ts';
import { sounds } from '../core/sound.ts';
import { capitalize, keysOf, random, takeRandom } from '../core/utils.ts';
import { ITEM_SLOTS } from '../data/items.ts';
import { MAX_POWER_RANK, POWERS } from '../data/powers.ts';
import { makeItem } from '../game/items.ts';
import { equipItem } from '../game/loot.ts';
import { state } from '../game/state.ts';
import { logEvent, summarizeItem } from '../save/log.ts';
import { TUNING } from '../tuning.ts';
import { openDialog } from './dialog.ts';
import { buttonHtml, itemCardHtml, joinHtml, powerCardContentHtml } from './html.ts';
import { updateLoadoutBar } from './hud.ts';
import { openItemChoice } from './item-choice.ts';

const OFFER_COUNT = 3;
const RARE_GAMBLE_CHANCE = 0.3;
/** Powers use the keys 1 to 3, and the gambles come right after. */
const FIRST_GAMBLE_KEY = OFFER_COUNT + 1;

function createOffers(): PowerOffer[] {
  const available = keysOf(POWERS).filter((id) => (state.powers[id] ?? 0) < MAX_POWER_RANK);
  const offers: PowerOffer[] = [];
  while (offers.length < OFFER_COUNT && available.length > 0) {
    offers.push({ power: takeRandom(available), isSold: false });
  }
  return offers;
}

function spendGold(price: number) {
  state.gold -= price;
  state.goldSpent += price;
  sounds.gold();
}

function priceOf(offer: PowerOffer) {
  return TUNING.powerPrice(state.powers[offer.power] ?? 0);
}

function canBuy(offer: PowerOffer) {
  const rank = state.powers[offer.power] ?? 0;
  return !state.hasBoughtPower && rank < MAX_POWER_RANK && state.gold >= priceOf(offer);
}

function canReroll() {
  return !state.hasBoughtPower && state.gold >= TUNING.rerollPrice;
}

function buyPower(offer: PowerOffer, offers: PowerOffer[]) {
  const price = priceOf(offer);
  const rank = (state.powers[offer.power] ?? 0) + 1;
  spendGold(price);
  state.powers[offer.power] = rank;
  offer.isSold = true;
  state.hasBoughtPower = true;
  logEvent('buy', {
    picked: offer.power,
    rank,
    cost: price,
    offered: offers.map(({ power }) => power),
  });
  updateLoadoutBar();
  openShop();
}

function gamble(slot: SlotId) {
  const price = TUNING.gamblePrice(state.gambleCount);
  spendGold(price);
  state.gambleCount++;
  const item = makeItem(random() < RARE_GAMBLE_CHANCE, slot);
  logEvent('gamble', { cost: price, ...summarizeItem(item) });
  if (state.items[slot]) {
    openItemChoice(item, openShop);
  } else {
    sounds.item();
    equipItem(item);
    openGambleResult(item);
  }
}

function rerollOffers() {
  spendGold(TUNING.rerollPrice);
  logEvent('reroll');
  state.shopOffers = createOffers();
  openShop();
}

function offerCardHtml(offer: PowerOffer, key: number) {
  const price = state.hasBoughtPower ? '' : `${priceOf(offer)} gold (${key})`;
  return `
    <button class="card" data-action="${key}" ${canBuy(offer) ? '' : 'disabled'}>
      ${powerCardContentHtml(offer.power, offer.isSold ? 'Sold' : undefined)}
      <b class="cost">${price}</b>
    </button>`;
}

/** Opens the camp's store, with the same offers until they are rerolled. */
export function openShop() {
  state.shopOffers ??= createOffers();
  const offers = state.shopOffers;
  const slots = keysOf(ITEM_SLOTS);
  const gamblePrice = TUNING.gamblePrice(state.gambleCount);
  const canGamble = state.gold >= gamblePrice;

  const leaveShop = () => {};
  const actions: Actions = { x: leaveShop, p: leaveShop };
  offers.forEach((offer, index) => {
    if (canBuy(offer)) {
      actions[index + 1] = () => buyPower(offer, offers);
    }
  });
  if (canGamble) {
    slots.forEach((slot, index) => {
      actions[FIRST_GAMBLE_KEY + index] = () => gamble(slot);
    });
  }
  if (canReroll()) {
    actions.r = rerollOffers;
  }

  const purchaseRule = state.hasBoughtPower
    ? 'That was the one power for this visit.'
    : 'You can buy one power per visit.';
  const gambleButtonHtml = (slot: SlotId, index: number) => {
    const key = FIRST_GAMBLE_KEY + index;
    const label = `${capitalize(slot)}, ${gamblePrice} gold (${key})`;
    return buttonHtml(key, label, { isSecondary: true, isDisabled: !canGamble });
  };
  openDialog(
    `<h2>Camp store</h2>
    <p>
      <b class="gold">${state.gold} gold.</b> ${purchaseRule}
      Gold you keep pays for permanent upgrades, but dying costs half of it.
    </p>
    <div class="cards">${joinHtml(offers, (offer, index) => offerCardHtml(offer, index + 1))}</div>
    <h3>Gamble: an unknown item, 3 in 10 are yellow</h3>
    <div class="button-row">${joinHtml(slots, gambleButtonHtml)}</div>
    <div class="button-row">
      ${buttonHtml('r', `New powers, ${TUNING.rerollPrice} gold (R)`, {
        isSecondary: true,
        isDisabled: !canReroll(),
      })}
      ${buttonHtml('x', 'Leave (X)')}
    </div>`,
    actions,
  );
  state.isShopOpen = true;
}

function openGambleResult(item: Item) {
  openDialog(
    `<h2>You won</h2>
    <div class="cards single-card">${itemCardHtml(item, 'Equipped')}</div>
    ${buttonHtml('g', 'Back to the store (Enter)')}`,
    { g: openShop, x: openShop },
  );
}
