/** The pause screen, which also shows the player's build and the recipes for evolving it. */
import { entriesOf } from '../core/utils.ts';
import { BOONS, CURSES } from '../data/routes.ts';
import { STATS } from '../data/stats.ts';
import { finishRun } from '../game/run.ts';
import { state } from '../game/state.ts';
import { openDialog } from './dialog.ts';
import { buttonHtml, wornItemsHtml } from './html.ts';
import { recipePanelHtml } from './recipes.ts';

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
  const stats = entriesOf(state.stats).map(([id, count]) => `${STATS[id].name} ${count}`);
  const resume = () => {};
  openDialog(
    `<h2>Paused</h2>
    ${routeHtml()}
    <p>${hasItems ? '' : 'You have no items yet. Elites drop them.'} ${stats.join(', ')}</p>
    <div class="cards">${wornItemsHtml()}</div>
    ${recipePanelHtml()}
    ${buttonHtml('g', 'Resume (P)')}
    ${buttonHtml('e', 'End the run and keep half the gold (E)', { isSecondary: true })}`,
    { g: resume, p: resume, e: () => finishRun('quit') },
  );
}
