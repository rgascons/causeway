/** The start screen. */
import type { Actions, ClassId } from '../types/index.ts';
import { isPracticeEnabled, isTouchScreen } from '../core/flags.ts';
import { keysOf } from '../core/utils.ts';
import { createBustedBuild, createSampleBuild, startPractice } from '../game/practice.ts';
import { startRide, startRideAtStation } from '../game/ride.ts';
import { state } from '../game/state.ts';
import { RIDE_ACT, WAVES } from '../data/waves.ts';
import { bank } from '../save/bank.ts';
import { openNewRun } from './acts.ts';
import { openClassChoice } from './classes.ts';
import { openDialog } from './dialog.ts';
import { openHelpScreen } from './help.ts';
import { buttonHtml, keyHint, paragraphHtml } from './html.ts';
import { bankStatusText, openUpgradeScreen } from './upgrades.ts';

/** Just enough to begin. The rest is on the help screen. */
function introductionHtml() {
  const controls = isTouchScreen()
    ? '<b>Hold and drag</b> to move. Tap <b>Dodge</b> to dash out of danger.'
    : `<b>WASD</b> or <b>arrow keys</b> to move. <b>Space</b> to dash out of danger.<br>
      <b>P</b> pauses, <b>M</b> mutes.`;
  return `<p>Your attacks fire on their own. Keep moving.</p><p>${controls}</p>`;
}

/** Opens the class choice for a practice run. */
function practice(begin: (id: ClassId) => void, act = 1) {
  return () => openClassChoice(begin, { act, isPractice: true });
}

const PRACTICE_ACTIONS: Actions = {
  t: practice(startRide, RIDE_ACT),
  s: practice((id) => startRideAtStation(id, 1), RIDE_ACT),
  v: practice((id) => startRideAtStation(id, 2), RIDE_ACT),
  d: practice((id) => startRideAtStation(id, 3), RIDE_ACT),
  c: practice((id) => startPractice(createSampleBuild(false, id))),
  b: practice((id) => startPractice(createSampleBuild(true, id), true)),
  f: practice((id) => startPractice(createSampleBuild(true, id, 2), true, 2), 2),
  x: practice((id) => startPractice(createBustedBuild(id), true)),
  z: practice((id) => startPractice(createBustedBuild(id, 2), true, 2), 2),
};

function practiceButtonsHtml() {
  return `
    <h3>Practice</h3>
    ${buttonHtml('t', `Ride the last train, ${WAVES.length} waves${keyHint('T')}`, { isSecondary: true })}
    ${buttonHtml('s', `Ride from the first station${keyHint('S')}`, { isSecondary: true })}
    ${buttonHtml('v', `Ride from the second station${keyHint('V')}`, { isSecondary: true })}
    ${buttonHtml('d', `Fight both bosses${keyHint('D')}`, { isSecondary: true })}
    ${buttonHtml('c', `Start at the camp${keyHint('C')}`, { isSecondary: true })}
    ${buttonHtml('b', `Fight the Bellringer${keyHint('B')}`, { isSecondary: true })}
    ${buttonHtml('f', `Fight the Foreman${keyHint('F')}`, { isSecondary: true })}
    ${buttonHtml('x', `Bellringer, busted build${keyHint('X')}`, { isSecondary: true })}
    ${buttonHtml('z', `Foreman, busted build${keyHint('Z')}`, { isSecondary: true })}`;
}

/** The first screen: the controls, and where to begin. */
export function openStartScreen() {
  const hasProgress =
    bank.gold > 0 || keysOf(bank.upgrades).length > 0 || bank.unlockedClasses.length > 0;
  openDialog(
    `<h1>Causeway</h1>
    ${introductionHtml()}
    ${hasProgress ? `<p><b class="gold">${bank.gold} gold to spend</b></p>` : ''}
    ${paragraphHtml(bankStatusText())}
    ${buttonHtml('g', `Start${keyHint('Enter')}`)}
    ${hasProgress ? buttonHtml('u', `Upgrades${keyHint('U')}`, { isSecondary: true }) : ''}
    ${buttonHtml('h', `How to play${keyHint('H')}`, { isSecondary: true })}
    ${isPracticeEnabled() ? practiceButtonsHtml() : ''}`,
    {
      g: openNewRun,
      u: openUpgradeScreen,
      h: () => openHelpScreen(openStartScreen),
      ...(isPracticeEnabled() ? PRACTICE_ACTIONS : {}),
    },
  );
  state.openScreen = 'start';
}
