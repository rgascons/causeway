/** Choosing the next stretch of the ride, at a station. */
import type { Actions, StretchId } from '../types/index.ts';
import { keysOf } from '../core/utils.ts';
import { STRETCHES } from '../data/waves.ts';
import { state } from '../game/state.ts';
import { openDialog } from './dialog.ts';
import { buttonHtml, cardKeysText, joinHtml, keyHint, paragraphHtml } from './html.ts';

function stretchCardHtml(id: StretchId, key: number) {
  const { name, description, cost, reward } = STRETCHES[id];
  return `
    <button class="card" data-action="${key}">
      <strong>${name}</strong>
      <span>${description}</span>
      ${cost ? `<div class="curse"><b>${cost}</b></div>` : ''}
      <div class="boon"><b>${reward}</b></div>
    </button>`;
}

/** Offers every stretch, and calls back with the one that is chosen. */
export function openStationChoice(onChoose: (id: StretchId) => void) {
  const ids = keysOf(STRETCHES);
  const actions: Actions = {};
  ids.forEach((id, index) => {
    actions[index + 1] = () => onChoose(id);
  });
  openDialog(
    `<h2>Which way from here?</h2>
    <div class="cards">${joinHtml(ids, (id, index) => stretchCardHtml(id, index + 1))}</div>
    ${paragraphHtml(
      `You have ${Math.ceil(state.hero.health)} of ${state.totals.maxHealth} health.`,
      cardKeysText(ids.length),
    )}`,
    actions,
  );
}

/** The last moment to breathe before the bosses at the end of the line. */
export function openFinaleDialog(onContinue: () => void) {
  openDialog(
    `<h2>The end of the line</h2>
    <p>It is snowing up here. You hear a bell, and a drill.</p>
    ${buttonHtml('g', `Step off the train${keyHint('Enter')}`)}`,
    { g: onContinue },
  );
}
