/** The pause screen, which also shows the player's stats, items and recipes. */
import { BOONS, CURSES } from '../data/routes.ts';
import { finishRun } from '../game/run.ts';
import { isPracticeRun, state } from '../game/state.ts';
import { openDialog } from './dialog.ts';
import { openHelpScreen } from './help.ts';
import { buttonHtml, keyHint, wornItemsHtml } from './html.ts';
import { recipePanelHtml } from './recipes.ts';
import { statPanelHtml } from './stats.ts';

function routeHtml() {
  const { curse, boon } = state.route;
  if (!curse || !boon) {
    return '';
  }
  const curseHtml = `<b class="curse-text">${CURSES[curse].description}.</b>`;
  const boonHtml = `<b class="boon-text">${BOONS[boon].description}.</b>`;
  return `<p>${curseHtml} ${boonHtml}</p>`;
}

/** Pauses the run, and shows the player's build. */
export function openPauseScreen() {
  const hasItems = Object.values(state.items).length > 0;
  const resume = () => {};
  const endLabel = isPracticeRun()
    ? `End practice${keyHint('E')}`
    : `End the run and keep half the gold${keyHint('E')}`;
  // the buttons come first, because a full build is taller than most windows
  openDialog(
    `<h2>Paused</h2>
    ${routeHtml()}
    ${buttonHtml('g', `Resume${keyHint('P')}`)}
    ${buttonHtml('h', `How to play${keyHint('H')}`, { isSecondary: true })}
    ${buttonHtml('e', endLabel, { isSecondary: true })}
    ${statPanelHtml()}
    <h3>Items</h3>
    ${hasItems ? `<div class="cards">${wornItemsHtml()}</div>` : '<p>You have no items yet. Elites drop them.</p>'}
    ${recipePanelHtml()}`,
    {
      g: resume,
      p: resume,
      h: () => openHelpScreen(openPauseScreen),
      e: () => finishRun('quit'),
    },
  );
}
