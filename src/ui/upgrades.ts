/** The permanent upgrade shop, open between runs. */
import type { Actions, UpgradeId } from '../types/index.ts';
import { sounds } from '../core/sound.ts';
import { keysOf } from '../core/utils.ts';
import { UPGRADES } from '../data/upgrades.ts';
import { state } from '../game/state.ts';
import {
  bank,
  canBuyUpgrade,
  hasBankSaveFailed,
  isBankLoaded,
  nextRankPrice,
  saveBank,
} from '../save/bank.ts';
import { hasLookedForStore, store } from '../save/store.ts';
import { openNewRun } from './acts.ts';
import { acceptInputAfter, openDialog } from './dialog.ts';
import { buttonHtml, joinHtml, keyHint } from './html.ts';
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
  if (!store && hasLookedForStore) {
    return 'This browser does not let the game save, so your gold and upgrades are gone when you close the page.';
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

/** The keys 1 to 9 and then 0 choose the ten upgrades. */
function keyFor(index: number) {
  return String((index + 1) % 10);
}

function upgradeCardHtml(id: UpgradeId, key: string, canBuy: boolean) {
  const { name, description, maxRank } = UPGRADES[id];
  const rank = bank.upgrades[id] ?? 0;
  const price = rank < maxRank ? `${nextRankPrice(id)} gold${keyHint(key)}` : 'Complete';
  const pips = '<i class="full"></i>'.repeat(rank) + '<i></i>'.repeat(maxRank - rank);
  return `
    <button class="card" data-action="${key}" ${canBuy ? '' : 'disabled'}>
      <strong>${name}</strong>
      <div>${description}</div>
      <span class="pips" aria-label="${rank} of ${maxRank} bought">${pips}</span>
      <b class="cost">${price}</b>
    </button>`;
}

/** Where gold from the last run is spent on permanent upgrades. */
export function openUpgradeScreen() {
  const actions: Actions = { g: openNewRun, x: openStartScreen, p: openStartScreen };
  const upgradeIds = keysOf(UPGRADES);
  upgradeIds.forEach((id, index) => {
    if (canBuyUpgrade(id)) {
      actions[keyFor(index)] = () => buyRank(id);
    }
  });

  openDialog(
    `<h2>Permanent upgrades</h2>
    <p>
      <b class="gold">${bank.gold} gold.</b> ${bankStatusText()}
      What you buy is yours for good, and what you do not spend is lost when your next run begins.
    </p>
    <div class="cards upgrade-cards">
      ${joinHtml(upgradeIds, (id, index) => upgradeCardHtml(id, keyFor(index), canBuyUpgrade(id)))}
    </div>
    ${buttonHtml('g', `Start a run${keyHint('Enter')}`)}
    ${buttonHtml('x', `Back${keyHint('X')}`, { isSecondary: true })}`,
    actions,
  );
  acceptInputAfter(INPUT_DELAY_MILLISECONDS);
  state.openScreen = 'upgrades';
}
