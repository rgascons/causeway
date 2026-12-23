/** How the bot answers the dialogs that open during a run. */
import type { RunState } from '../../src/types/index.ts';
import { pickRandom } from '../../src/core/utils.ts';
import { state } from '../../src/game/state.ts';
import { acceptInputAfter, chooseAction } from '../../src/ui/dialog.ts';
import type { BotOptions } from './options.ts';

const EVOLUTION_PREFIX = 'evolution:';
const HEAL_KEY = '4';

/** Which of the offered choices to take: the index in the list. */
function pickChoice(choices: string[], options: BotOptions) {
  const evolution = choices.findIndex((id) => id.startsWith(EVOLUTION_PREFIX));
  if (evolution >= 0 && options.canEvolve !== false) {
    return evolution;
  }
  const favorite = options.favorites?.find((id) => choices.includes(id));
  if (favorite) {
    return choices.indexOf(favorite);
  }
  const plainChoices = choices.filter((id) => !id.startsWith(EVOLUTION_PREFIX));
  if (plainChoices.length === 0) {
    return 0;
  }
  // half of the time it improves what it has most of, and otherwise it picks anything
  const powers = state.powers as Record<string, number>;
  const rankOf = (id: string) => powers[id] ?? 0;
  const bestOwned = plainChoices.reduce((best, id) => (rankOf(id) > rankOf(best) ? id : best));
  return choices.indexOf(Math.random() < 0.5 ? bestOwned : pickRandom(plainChoices));
}

function pickKey(options: BotOptions, run: RunState): string {
  const actions = run.dialogActions!;
  if (run.isShopOpen) {
    const purchases = Object.keys(actions).filter((key) => /^[1-7]$/.test(key));
    return purchases.length > 0 ? pickRandom(purchases) : 'x';
  }
  if (run.choices) {
    if (options.alwaysHeals && actions[HEAL_KEY]) {
      return HEAL_KEY;
    }
    return String(pickChoice(run.choices, options) + 1);
  }
  if (actions.e) {
    return pickRandom(['e', 'q']); // equip or salvage
  }
  if (actions.g) {
    return 'g'; // the main button
  }
  return pickRandom(['1', '2', '3']); // a route
}

/** Picks something in the open dialog. */
export function answerDialog(options: BotOptions) {
  acceptInputAfter(-1);
  chooseAction(pickKey(options, state));
}
