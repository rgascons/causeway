/** Choosing an act, for players who have more than one. */
import type { Act, Actions, Item } from '../types/index.ts';
import { ACTS } from '../data/acts.ts';
import { describeEffect } from '../data/items.ts';
import { TILESETS } from '../data/tiles.ts';
import { floorPatternOf } from '../draw/tiles.ts';
import { startFullRun } from '../game/run.ts';
import { state } from '../game/state.ts';
import { bank, isActUnlocked } from '../save/bank.ts';
import { openClassChoice } from './classes.ts';
import { openDialog } from './dialog.ts';
import { buttonHtml, joinHtml, keyHint } from './html.ts';
import { openStartScreen } from './start.ts';

/** Suggested the next time. At first that is the newest act the player has. */
let lastAct: number | null = null;

function actCardHtml({ name, description, tiles }: Act, number: number) {
  const tileset = TILESETS[tiles[0]];
  floorPatternOf(tileset); // painting the floor also makes its preview picture
  const background = tileset.previewUrl
    ? `url(${tileset.previewUrl}) 0 0/84px`
    : tileset.groutColor;
  const isUnlocked = isActUnlocked(number);
  return `
    <button class="card route" data-action="${number}" ${isUnlocked ? '' : 'disabled'}>
      <i style="background:${background};border-color:${tileset.waterColors[0]}"></i>
      <span>Act ${number}</span>
      <strong>${name}</strong>
      <div>${isUnlocked ? description : `Beat act ${number - 1} to come here`}</div>
    </button>`;
}

function keptItemHtml(item: Item) {
  return `<p>You begin with the item you kept: <b class="gold">${item.name}</b>. ${describeEffect(item)}.</p>`;
}

function openActChoice() {
  const chooseAct = (number: number) => {
    lastAct = number;
    openClassChoice((classId) => startFullRun(classId, number), { act: number, isFullRun: true });
  };
  const newestAct = Math.min(ACTS.length, bank.actsBeaten + 1);
  const suggestedAct = lastAct ?? newestAct;
  const actions: Actions = {
    g: () => chooseAct(suggestedAct),
    x: openStartScreen,
    p: openStartScreen,
  };
  for (let number = 1; number <= newestAct; number++) {
    actions[number] = () => chooseAct(number);
  }
  openDialog(
    `<h2>Where to?</h2>
    <div class="cards">${joinHtml(ACTS, (act, index) => actCardHtml(act, index + 1))}</div>
    <p>Every run crosses one act, and starts again at level 1.</p>
    ${bank.keptItem ? keptItemHtml(bank.keptItem) : ''}
    ${buttonHtml('g', `${ACTS[suggestedAct - 1].name}${keyHint('Enter')}`)}
    ${buttonHtml('x', `Back${keyHint('X')}`, { isSecondary: true })}`,
    actions,
  );
  state.openScreen = 'acts';
}

/** Begins a new run: with an act of the player's choice, if they have more than one, and a class. */
export function openNewRun() {
  if (isActUnlocked(2)) {
    openActChoice();
  } else {
    openClassChoice((classId) => startFullRun(classId, 1), { isFullRun: true });
  }
}
