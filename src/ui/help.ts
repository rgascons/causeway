/** How to play, for whoever asks. It opens from the start screen and the pause screen. */
import { isAndroidApp, isTouchScreen } from '../core/flags.ts';
import { BELLRINGER } from '../data/boss.ts';
import { EVOLUTION_RANK } from '../data/evolutions.ts';
import { areEvolutionsUnlocked } from '../game/evolutions.ts';
import { keepsRunLogs, store } from '../save/store.ts';
import { openDialog } from './dialog.ts';
import { buttonHtml, joinHtml, keyHint } from './html.ts';

function controlsText() {
  return isTouchScreen()
    ? 'Hold and drag anywhere to move. Tap the Dodge button to dodge.'
    : 'WASD, arrow keys, or hold and drag to move. Space dodges, P pauses, M mutes.';
}

/** What evolving means is only explained once it is unlocked. */
function evolutionText() {
  return areEvolutionsUnlocked()
    ? `A power at rank ${EVOLUTION_RANK} can evolve if you also own its partner. Pause to see the recipes.`
    : `Defeat ${BELLRINGER.nameInText} to learn how powers evolve.`;
}

/** Where the player's progress goes, which depends on where the game runs. Empty if nowhere. */
function savingText() {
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

/** Shows the rules. `goBack` opens the screen it came from. */
export function openHelpScreen(goBack: () => void) {
  const allTopics: [title: string, text: string][] = [
    ['Controls', controlsText()],
    ['Dodging', 'Nothing can hurt you during a dodge. Then it needs 2.5 seconds.'],
    ['Gates', 'Kill the elites at a gate to open it and gain a level.'],
    ['Shrines', 'Stand on one to call elites that carry double gold.'],
    [
      'The way',
      'Cross four maps, each harder than the last, with a camp on the way and a boss at the end.',
    ],
    ['Powers', evolutionText()],
    [
      'Gold',
      'It buys permanent upgrades and classes between runs. Dying costs half of it, and what you do not spend is lost when your next run begins.',
    ],
    ['Saving', savingText()],
  ];
  const topics = allTopics.filter(([, text]) => text);
  openDialog(
    `<h2>How to play</h2>
    <dl class="help">
      ${joinHtml(topics, ([title, text]) => `<dt>${title}</dt><dd>${text}</dd>`)}
    </dl>
    ${buttonHtml('g', `Back${keyHint('Enter')}`)}`,
    { g: goBack, x: goBack, p: goBack },
  );
}
