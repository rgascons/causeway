/** Choosing a class, before every run and every practice, and unlocking new ones. */
import type { Actions, ClassId } from '../types/index.ts';
import { sounds } from '../core/sound.ts';
import { keysOf } from '../core/utils.ts';
import { CLASSES, DEFAULT_CLASS } from '../data/classes.ts';
import { EVOLUTIONS } from '../data/evolutions.ts';
import { POWERS } from '../data/powers.ts';
import { spriteUrl } from '../draw/sprites.ts';
import { areEvolutionsUnlocked } from '../game/evolutions.ts';
import { startRun } from '../game/run.ts';
import { state } from '../game/state.ts';
import {
  bank,
  canBuyAnything,
  canUnlockClass,
  isClassUnlocked,
  unlockClass,
} from '../save/bank.ts';
import { openDialog } from './dialog.ts';
import { buttonHtml, joinHtml } from './html.ts';
import { openStartScreen } from './start.ts';
import { bankStatusText, openUpgradeScreen } from './upgrades.ts';

type BeginWithClass = (id: ClassId) => void;

/** Suggested the next time, so that playing the same class again takes one key. */
let lastClass: ClassId = DEFAULT_CLASS;

/** What the open choice does once a class is chosen, and whether that costs unspent gold. */
let beginWithClass: BeginWithClass = (id) => startRun(id);
let losesGold = false;

function classCardHtml(id: ClassId, key: number) {
  const { name, description, startingPower, price } = CLASSES[id];
  const evolution = EVOLUTIONS[startingPower];
  const canEvolve = areEvolutionsUnlocked();
  const isLocked = !isClassUnlocked(id);
  const isDisabled = isLocked && !canUnlockClass(id);
  return `
    <button
      class="card class ${isLocked ? 'is-locked' : ''}"
      data-action="${key}"
      ${isDisabled ? 'disabled' : ''}
    >
      <i style="background-image:url(${spriteUrl(id)})"></i>
      <strong>${name}</strong>
      <span>${description}</span>
      <div class="starting-power">${POWERS[startingPower].icon} ${POWERS[startingPower].name}</div>
      ${canEvolve ? `<em class="hint">With ${POWERS[evolution.partner].name}: ${evolution.name}</em>` : ''}
      ${isLocked ? `<b class="cost">Unlock for ${price} gold (${key})</b>` : ''}
    </button>`;
}

function chooseClass(id: ClassId) {
  lastClass = id;
  beginWithClass(id);
}

/** Buys the class and stays on the screen, so that a slip of the key cannot also start a run. */
function buyClass(id: ClassId) {
  unlockClass(id);
  lastClass = id;
  sounds.gold();
  refreshClassChoice();
}

/** The last warning before unspent gold is lost. */
function unspentGoldHtml() {
  if (!losesGold || bank.gold === 0) {
    return '';
  }
  if (!canBuyAnything()) {
    return `<p>Your last ${bank.gold} gold buys nothing more, and is lost when the run begins.</p>`;
  }
  return `
    <div class="warning">
      <span><b class="gold">You still have ${bank.gold} gold to spend.</b> It is lost when the run begins.</span>
      ${buttonHtml('u', 'Spend it (U)')}
    </div>`;
}

/** Shows the class choice again, after the bank has changed. */
export function refreshClassChoice() {
  const classIds = keysOf(CLASSES);
  const actions: Actions = {
    g: () => chooseClass(lastClass),
    x: openStartScreen,
    p: openStartScreen,
    u: openUpgradeScreen,
  };
  classIds.forEach((id, index) => {
    if (isClassUnlocked(id)) {
      actions[index + 1] = () => chooseClass(id);
    } else if (canUnlockClass(id)) {
      actions[index + 1] = () => buyClass(id);
    }
  });

  const hasLockedClasses = classIds.some((id) => !isClassUnlocked(id));
  openDialog(
    `<h2>Who crosses the causeway?</h2>
    ${unspentGoldHtml()}
    ${hasLockedClasses && !losesGold ? `<p><b class="gold">${bank.gold} gold.</b> ${bankStatusText()}</p>` : ''}
    <div class="cards class-cards">
      ${joinHtml(classIds, (id, index) => classCardHtml(id, index + 1))}
    </div>
    <p>Click one, or press 1 to ${classIds.length}. Unlocked classes are yours for good.</p>
    ${buttonHtml('g', `${CLASSES[lastClass].name} (Enter)`)}
    ${buttonHtml('x', 'Back (X)', { isSecondary: true })}`,
    actions,
  );
  state.openScreen = 'classes';
}

/**
 * Offers the classes, and begins with the one that is chosen. `isFullRun` warns players who still
 * have gold, because they are about to lose it.
 */
export function openClassChoice(begin: BeginWithClass, isFullRun = false) {
  beginWithClass = begin;
  losesGold = isFullRun;
  refreshClassChoice();
}
