/** The permanent upgrade shop, open between runs. */
import type { Actions, UpgradeId } from '../types/index.ts';
import { sounds } from '../core/sound.ts';
import { keysOf } from '../core/utils.ts';
import { UPGRADES } from '../data/upgrades.ts';
import { startRun } from '../game/run.ts';
import { state } from '../game/state.ts';
import {
  bank,
  hasBankSaveFailed,
  isBankLoaded,
  nextRankPrice,
  pricePaidFor,
  saveBank,
} from '../save/bank.ts';
import { store } from '../save/store.ts';
import { acceptInputAfter, openDialog } from './dialog.ts';
import { buttonHtml, joinHtml } from './html.ts';
import { openStartScreen } from './start.ts';

/** Shorter than usual, so several ranks can be bought quickly. */
const INPUT_DELAY_MILLISECONDS = 90;

/** Tells the player about anything unusual with their saved gold. */
export function bankStatusText() {
  if (store && !isBankLoaded) {
    return 'Loading your saved gold...';
  }
  if (hasBankSaveFailed) {
    return 'Your gold could not be saved. It will be tried again after your next purchase or run.';
  }
  if (!store) {
    return 'Gold and upgrades last until you close this page. They are only saved on claude.ai while signed in, or when played with npm start.';
  }
  return '';
}

function buyRank(id: UpgradeId) {
  bank.gold -= nextRankPrice(id);
  bank.upgrades[id] = (bank.upgrades[id] ?? 0) + 1;
  sounds.gold();
  void saveBank();
  openUpgradeScreen();
}

function refundAll() {
  bank.gold += totalSpent();
  bank.upgrades = {};
  void saveBank();
  openUpgradeScreen();
}

function totalSpent() {
  return keysOf(UPGRADES).reduce((total, id) => total + pricePaidFor(id), 0);
}

/** The keys 1 to 9 and then 0 choose the ten upgrades. */
function keyFor(index: number) {
  return String((index + 1) % 10);
}

function upgradeCardHtml(id: UpgradeId, key: string, canBuy: boolean) {
  const { name, description, maxRank } = UPGRADES[id];
  const rank = bank.upgrades[id] ?? 0;
  const price = rank < maxRank ? `${nextRankPrice(id)} gold (${key})` : 'Complete';
  const pips = '<i class="full"></i>'.repeat(rank) + '<i></i>'.repeat(maxRank - rank);
  return `
    <button class="card" data-action="${key}" ${canBuy ? '' : 'disabled'}>
      <strong>${name}</strong>
      <div>${description}</div>
      <span class="pips" aria-label="${rank} of ${maxRank} bought">${pips}</span>
      <b class="cost">${price}</b>
    </button>`;
}

/** Where banked gold is spent on permanent upgrades. */
export function openUpgradeScreen() {
  const isShopOpen = !store || isBankLoaded;
  const canBuy = (id: UpgradeId) =>
    isShopOpen && (bank.upgrades[id] ?? 0) < UPGRADES[id].maxRank && bank.gold >= nextRankPrice(id);
  const canRefund = isShopOpen && totalSpent() > 0;

  const actions: Actions = { g: startRun, x: openStartScreen, p: openStartScreen };
  const upgradeIds = keysOf(UPGRADES);
  upgradeIds.forEach((id, index) => {
    if (canBuy(id)) {
      actions[keyFor(index)] = () => buyRank(id);
    }
  });
  if (canRefund) {
    actions.z = refundAll;
  }

  openDialog(
    `<h2>Permanent upgrades</h2>
    <p><b class="gold">${bank.gold} gold.</b> ${bankStatusText()}</p>
    <div class="cards upgrade-cards">
      ${joinHtml(upgradeIds, (id, index) => upgradeCardHtml(id, keyFor(index), canBuy(id)))}
    </div>
    ${buttonHtml('g', 'Start a run (Enter)')}
    ${buttonHtml('x', 'Back (X)', { isSecondary: true })}
    ${canRefund ? buttonHtml('z', `Refund all ${totalSpent()} gold (Z)`, { isSecondary: true }) : ''}`,
    actions,
  );
  acceptInputAfter(INPUT_DELAY_MILLISECONDS);
  state.openScreen = 'upgrades';
}
