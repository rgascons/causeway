/** The start screen. */
import type { Actions, ClassId } from '../types/index.ts';
import { isAndroidApp, isPracticeEnabled } from '../core/flags.ts';
import { keysOf } from '../core/utils.ts';
import { BELLRINGER } from '../data/boss.ts';
import { areEvolutionsUnlocked } from '../game/evolutions.ts';
import { createBustedBuild, createSampleBuild, startPractice } from '../game/practice.ts';
import { state } from '../game/state.ts';
import { bank } from '../save/bank.ts';
import { keepsRunLogs, store } from '../save/store.ts';
import { openNewRun } from './acts.ts';
import { openClassChoice } from './classes.ts';
import { openDialog } from './dialog.ts';
import { buttonHtml } from './html.ts';
import { bankStatusText, openUpgradeScreen } from './upgrades.ts';

/** Where the player's progress goes, which depends on where the game runs. */
function savingHtml() {
  if (!store) {
    return '';
  }
  if (isAndroidApp()) {
    return 'Your progress is saved on this phone.';
  }
  return keepsRunLogs()
    ? 'Your progress and a log of each run are saved on this computer.'
    : 'Your progress is saved in this browser.';
}

function controlsHtml() {
  const dodgeText = "you can't be hurt while dashing, then it needs 2.5 seconds.";
  return isAndroidApp()
    ? `<b>Hold and drag</b> anywhere to move. <b>Dodge</b> with the round button: ${dodgeText}`
    : `<b>WASD, arrow keys, or hold and drag</b> to move. <b>Space</b> dodges: ${dodgeText}
      <b>P</b> pauses, <b>M</b> mutes.`;
}

/** How to play. What evolving means is only explained once it is unlocked. */
function introductionHtml() {
  const evolutionText = areEvolutionsUnlocked()
    ? 'A power at rank 5 can evolve if you also own its partner: pause to see the recipes.'
    : `Defeat ${BELLRINGER.nameInText} to learn how powers evolve.`;
  return `
  <p>
    Cross the maps of an act, each harder than the last, with a camp on the way and a boss at the
    end.
    Attacks fire on their own, so your job is where to stand and when to move. Between maps you
    choose the way on: a place, a curse and a boon. ${evolutionText}
  </p>
  <p>${controlsHtml()}</p>
  <p>
    Kill the elites at a gate to open it and gain a level. Stand on a shrine to call an elite that
    carries double gold. Gold you bring back buys permanent upgrades and unlocks classes, but dying
    costs half of it, and what you do not spend is lost when your next run begins.
    ${savingHtml()}
  </p>`;
}

/** Opens the class choice for a practice run. */
function practice(begin: (id: ClassId) => void, act = 1) {
  return () => openClassChoice(begin, { act, isPractice: true });
}

const PRACTICE_ACTIONS: Actions = {
  c: practice((id) => startPractice(createSampleBuild(false, id))),
  b: practice((id) => startPractice(createSampleBuild(true, id), true)),
  f: practice((id) => startPractice(createSampleBuild(true, id, 2), true, 2), 2),
  x: practice((id) => startPractice(createBustedBuild(id), true)),
  z: practice((id) => startPractice(createBustedBuild(id, 2), true, 2), 2),
};

function practiceButtonsHtml() {
  return `
    <h3>Practice</h3>
    ${buttonHtml('c', 'Start at the camp (C)', { isSecondary: true })}
    ${buttonHtml('b', 'Fight the Bellringer (B)', { isSecondary: true })}
    ${buttonHtml('f', 'Fight the Foreman (F)', { isSecondary: true })}
    ${buttonHtml('x', 'Bellringer, busted build (X)', { isSecondary: true })}
    ${buttonHtml('z', 'Foreman, busted build (Z)', { isSecondary: true })}`;
}

/** The first screen: how to play, and where to begin. */
export function openStartScreen() {
  const hasProgress =
    bank.gold > 0 || keysOf(bank.upgrades).length > 0 || bank.unlockedClasses.length > 0;
  openDialog(
    `<h1>Causeway</h1>
    ${introductionHtml()}
    ${hasProgress ? `<p><b class="gold">${bank.gold} gold to spend</b></p>` : ''}
    <p>${bankStatusText()}</p>
    ${buttonHtml('g', 'Start (Enter)')}
    ${hasProgress ? buttonHtml('u', 'Upgrades (U)', { isSecondary: true }) : ''}
    ${isPracticeEnabled() ? practiceButtonsHtml() : ''}`,
    {
      g: openNewRun,
      u: openUpgradeScreen,
      ...(isPracticeEnabled() ? PRACTICE_ACTIONS : {}),
    },
  );
  state.openScreen = 'start';
}
