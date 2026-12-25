/** Choosing a class, before every run and every practice, and unlocking new ones. */
import type { Actions, ClassId } from '../types/index.ts';
import { sounds } from '../core/sound.ts';
import { keysOf } from '../core/utils.ts';
import { canPlayAct, CLASSES, DEFAULT_CLASS } from '../data/classes.ts';
import { BELLRINGER } from '../data/boss.ts';
import { findEvolutionWith } from '../data/evolutions.ts';
import { POWERS } from '../data/powers.ts';
import { spriteUrl } from '../draw/sprites.ts';
import { areEvolutionsUnlocked } from '../game/evolutions.ts';
import { startRun } from '../game/run.ts';
import { state } from '../game/state.ts';
import {
  bank,
  canBuyAnything,
  canUnlockClass,
  isActUnlocked,
  isClassUnlocked,
  unlockClass,
} from '../save/bank.ts';
import { openDialog } from './dialog.ts';
import { buttonHtml, cardKeysText, joinHtml, keyHint, paragraphHtml } from './html.ts';
import { openStartScreen } from './start.ts';
import { bankStatusText, openUpgradeScreen } from './upgrades.ts';

type BeginWithClass = (id: ClassId) => void;

/** Suggested the next time, so that playing the same class again takes one key. */
let lastClass: ClassId = DEFAULT_CLASS;

/** What the open choice does once a class is chosen, and whether that costs unspent gold. */
let beginWithClass: BeginWithClass = (id) => startRun(id);
let losesGold = false;
let chosenAct = 1;
let isPractice = false;

/** Whether a class can be chosen now. In practice that is all of them, bought or not. */
function isPlayable(id: ClassId) {
  return isPractice || isClassUnlocked(id);
}

function classCardHtml(id: ClassId, key: number) {
  const { name, description, startingPower, price } = CLASSES[id];
  const evolution = areEvolutionsUnlocked() ? findEvolutionWith(startingPower) : null;
  const isLocked = !isPlayable(id);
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
      ${evolution ? `<em class="hint">With ${POWERS[evolution.otherPower].name}: ${evolution.name}</em>` : ''}
      ${isLocked ? `<b class="cost">Unlock for ${price} gold${keyHint(key)}</b>` : ''}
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
      ${buttonHtml('u', `Spend it${keyHint('U')}`)}
    </div>`;
}

/** Where to find the classes that are not on this screen. */
function othersText() {
  return isActUnlocked(2)
    ? 'Others wait in the mines, and only go down from there.'
    : `Others will join you once you defeat ${BELLRINGER.nameInText}.`;
}

/** Shows the class choice again, after the bank has changed. */
export function refreshClassChoice() {
  const classIds = keysOf(CLASSES).filter((id) => canPlayAct(id, chosenAct));
  const suggestedClass = classIds.includes(lastClass) ? lastClass : DEFAULT_CLASS;
  const areAllHere = classIds.length === keysOf(CLASSES).length;
  const actions: Actions = {
    g: () => chooseClass(suggestedClass),
    x: openStartScreen,
    p: openStartScreen,
    u: openUpgradeScreen,
  };
  classIds.forEach((id, index) => {
    if (isPlayable(id)) {
      actions[index + 1] = () => chooseClass(id);
    } else if (canUnlockClass(id)) {
      actions[index + 1] = () => buyClass(id);
    }
  });

  const hasLockedClasses = classIds.some((id) => !isPlayable(id));
  openDialog(
    `<h2>Who are you this time?</h2>
    ${unspentGoldHtml()}
    ${hasLockedClasses && !losesGold ? `<p><b class="gold">${bank.gold} gold.</b> ${bankStatusText()}</p>` : ''}
    <div class="cards class-cards ${areAllHere ? 'is-crowded' : ''}">
      ${joinHtml(classIds, (id, index) => classCardHtml(id, index + 1))}
    </div>
    ${paragraphHtml(
      cardKeysText(classIds.length),
      isPractice ? 'In practice you can play them all.' : '',
      areAllHere ? '' : othersText(),
    )}
    ${buttonHtml('g', `${CLASSES[suggestedClass].name}${keyHint('Enter')}`)}
    ${buttonHtml('x', `Back${keyHint('X')}`, { isSecondary: true })}`,
    actions,
  );
  state.openScreen = 'classes';
}

interface ClassChoiceOptions {
  /** The act that is about to be played. Not every class can play every act. */
  act?: number;
  /** Warns players who still have gold, because they are about to lose it. */
  isFullRun?: boolean;
  /** Opens every class for free, just for this choice. */
  isPractice?: boolean;
}

/** Offers the classes, and begins with the one that is chosen. */
export function openClassChoice(
  begin: BeginWithClass,
  { act = 1, isFullRun = false, isPractice: isForPractice = false }: ClassChoiceOptions = {},
) {
  beginWithClass = begin;
  chosenAct = act;
  losesGold = isFullRun;
  isPractice = isForPractice;
  refreshClassChoice();
}
