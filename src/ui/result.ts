/** The screen at the end of a run. */
import type { Actions, Item, MapSummary, RunResult } from '../types/index.ts';
import { getElement } from '../core/dom.ts';
import { isPracticeEnabled } from '../core/flags.ts';
import { sounds } from '../core/sound.ts';
import { formatTime } from '../core/utils.ts';
import { BELLRINGER } from '../data/boss.ts';
import { EVOLUTION_RANK, EVOLUTION_UNLOCK_ACT } from '../data/evolutions.ts';
import { campStageOf } from '../data/acts.ts';
import { WAVES } from '../data/waves.ts';
import { bossHealthShare, isBossFightActive } from '../enemies/boss.ts';
import { areEvolutionsUnlocked } from '../game/evolutions.ts';
import { ITEM_KEEPING_ACT, keepableItems, keepItem } from '../game/keeping.ts';
import { currentAct, currentBoss, currentStageName, isPracticeRun, state } from '../game/state.ts';
import { bank } from '../save/bank.ts';
import { keepsRunLogs } from '../save/store.ts';
import { openNewRun } from './acts.ts';
import { openDialog } from './dialog.ts';
import { buttonHtml, itemCardHtml, joinHtml, keyHint } from './html.ts';
import { openUpgradeScreen } from './upgrades.ts';

const TITLES: Record<RunResult, string> = {
  won: 'You beat the act',
  died: 'You fell',
  quit: 'Run ended',
};

/** The rows of the table that compares the maps of this run, for tuning. */
const MAP_ROWS: [label: string, value: (summary: MapSummary) => string | number][] = [
  ['Time', (map) => formatTime(map.seconds)],
  ['Levels gained', (map) => map.levelsGained],
  ['Average gate fight', (map) => describeGateFight(map.averageGateFight)],
  ['Kills per second', (map) => map.pace.killsPerSecond],
  ['Quiet time', (map) => `${map.pace.quietPercent}%`],
  ['Longest wait for a reward', (map) => `${map.pace.longestRewardGap} s`],
];

function describeGateFight(seconds: number) {
  return seconds ? `${Math.round(seconds)} s` : 'none won';
}

/** One sentence about how far the run got. */
function describeEnding(result: RunResult) {
  if (state.ride) {
    return result === 'won'
      ? `You cleared all ${WAVES.length} waves.`
      : `You reached wave ${state.stage + 1} of ${WAVES.length}.`;
  }
  const act = currentAct();
  if (result === 'won') {
    const { startedAt, endedAt } = state.bossFight!;
    return `${currentBoss().name} fell in ${formatTime(endedAt - startedAt)}.`;
  }
  if (isBossFightActive()) {
    return `${currentBoss().name} had ${Math.ceil(bossHealthShare() * 100)}% of his health left.`;
  }
  if (state.stage === campStageOf(act)) {
    return 'You stopped at the camp.';
  }
  const percent = Math.round(state.bestProgress * 100);
  const map = currentStageName().toLowerCase();
  return `You got ${percent}% of the way across ${map} of ${act.mapCount}.`;
}

function mapTableHtml() {
  const maps = state.mapSummaries;
  return `
    <div class="table-wrapper">
      <table>
        <thead>
          <tr><th></th>${joinHtml(maps, (map) => `<th>${map.name}</th>`)}</tr>
        </thead>
        <tbody>
          ${joinHtml(
            MAP_ROWS,
            ([label, value]) =>
              `<tr><th>${label}</th>${joinHtml(maps, (map) => `<td>${value(map)}</td>`)}</tr>`,
          )}
        </tbody>
      </table>
    </div>`;
}

function factsHtml(goldKept: number) {
  const facts: [label: string, value: string | number][] = [
    ['Final level', state.level],
    ['Kills', state.kills],
    ['Elites killed', state.eliteKills],
    ['Gold spent', state.goldSpent],
    ['Gold brought back', goldKept],
    ['Total time', formatTime(state.time)],
  ];
  return `<dl>${joinHtml(
    facts,
    ([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`,
  )}</dl>`;
}

/** What the player unlocked with this run, or why a win in practice unlocked nothing. */
function rewardHtml(result: RunResult) {
  const isPracticeWin = result === 'won' && isPracticeRun();
  if (isPracticeWin && !areEvolutionsUnlocked()) {
    return `<p>Practice does not unlock anything. Defeat ${BELLRINGER.nameInText} in a full run, and your
      powers can evolve.</p>`;
  }
  if (!state.isFirstActWin) {
    return '';
  }
  if (state.act === ITEM_KEEPING_ACT) {
    return `
    <div class="card evolution reward">
      <strong>New: you can keep an item</strong>
      <div>
        When you lose a run, choose one of your items to begin the next one with. Each can be kept
        only once.
      </div>
    </div>`;
  }
  if (state.act !== EVOLUTION_UNLOCK_ACT) {
    return '';
  }
  return `
    <div class="card evolution reward">
      <strong>New: your powers can evolve</strong>
      <div>
        Bring a power to rank ${EVOLUTION_RANK} and own its partner, and it can become something
        greater. Pause during a run to see the recipes.
      </div>
    </div>`;
}

function spendingText() {
  return bank.gold > 0
    ? `You have ${bank.gold} to spend. What is left when your next run begins is lost.`
    : '';
}

function goldHtml(result: RunResult, goldKept: number, goldLost: number) {
  if (isPracticeRun()) {
    return 'Practice earns no gold.';
  }
  const rest = result === 'won' ? ', all of it' : `, ${goldLost} lost`;
  return `<b class="gold">${goldKept} gold brought back</b>${rest}. ${spendingText()}`;
}

/** The choice of an item for the next run. It can be changed until that begins. */
function keepItemHtml(items: Item[]) {
  if (items.length === 0) {
    return '';
  }
  const cardHtml = (item: Item, index: number) => {
    const isChosen = item === bank.keptItem;
    const caption = isChosen ? 'Kept for your next run' : `Keep${keyHint(index + 1)}`;
    return itemCardHtml(item, caption, { action: index + 1, isChosen });
  };
  return `
    <h3>${bank.keptItem ? 'You begin your next run with this' : 'Keep one item for your next run'}</h3>
    <div class="cards keep-cards">${joinHtml(items, cardHtml)}</div>`;
}

/** Numbers for tuning the game, which would only be in the way after an ordinary run. */
function tuningHtml() {
  const saveStatus = keepsRunLogs()
    ? 'Saving this run...'
    : 'This run was not recorded. Only the local server keeps logs of runs.';
  return `${mapTableHtml()}<p id="save-status">${saveStatus}</p>`;
}

/** Shows how the run went. `saving` is the last save of its log, which may still be running. */
export function openResultScreen(
  result: RunResult,
  goldKept: number,
  goldLost: number,
  saving: Promise<boolean>,
) {
  const showsTuning = isPracticeEnabled();
  const items = keepableItems();
  const actions: Actions = { u: openUpgradeScreen, g: openUpgradeScreen, r: openNewRun };
  items.forEach((item, index) => {
    actions[index + 1] = () => {
      keepItem(item);
      sounds.item();
      openResultScreen(result, goldKept, goldLost, saving);
    };
  });
  openDialog(
    `<h1>${state.ride && result === 'won' ? 'You made it' : TITLES[result]}</h1>
    <p>${describeEnding(result)} ${goldHtml(result, goldKept, goldLost)}</p>
    ${rewardHtml(result)}
    ${keepItemHtml(items)}
    ${factsHtml(goldKept)}
    ${showsTuning ? tuningHtml() : ''}
    ${buttonHtml('u', `Spend gold${keyHint('U')}`)}
    ${buttonHtml('r', `New run${keyHint('R')}`, { isSecondary: true })}`,
    actions,
  );
  if (keepsRunLogs() && showsTuning) {
    void showSaveResult(saving);
  }
}

async function showSaveResult(saving: Promise<boolean>) {
  const hasSaved = await saving;
  const status = getElement('#save-status');
  // the player may have moved on to another screen by now
  if (status) {
    status.textContent = hasSaved
      ? 'This run was recorded for tuning.'
      : 'This run could not be saved.';
  }
}
