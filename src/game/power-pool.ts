/** Which powers and evolutions a run can have. That depends on its act. */
import type { EvolutionId, PowerId } from '../types/index.ts';
import { keysOf, random, takeRandom } from '../core/utils.ts';
import { EVOLUTIONS } from '../data/evolutions.ts';
import { MAX_POWER_RANK, POWERS } from '../data/powers.ts';
import { currentAct, state } from './state.ts';

/** All powers of an act. Some only appear from a later act on. */
export function powersOfAct(act: number): PowerId[] {
  return keysOf(POWERS).filter((id) => (POWERS[id].firstAct ?? 1) <= act);
}

/** The evolutions of an act: those with both ingredients in it. */
export function evolutionsOfAct(act: number): EvolutionId[] {
  const powers = powersOfAct(act);
  return keysOf(EVOLUTIONS).filter(
    (id) => powers.includes(id) && powers.includes(EVOLUTIONS[id].partner),
  );
}

/** How many more powers the player can carry. */
export function freePowerSlots() {
  const { powerLimit = Infinity } = currentAct();
  return Math.max(0, powerLimit - keysOf(state.powers).length);
}

/**
 * The powers that can be offered: any that still has ranks to gain. Once the player carries as
 * many as they can, only those.
 */
export function offerablePowers(): PowerId[] {
  const candidates = freePowerSlots() > 0 ? powersOfAct(state.act) : keysOf(state.powers);
  return candidates.filter((id) => (state.powers[id] ?? 0) < MAX_POWER_RANK);
}

/**
 * The powers that would make a pair with one the player has, so that it could evolve. Empty once
 * they have any pair that has not evolved yet.
 */
function matchingPowers(): PowerId[] {
  const { powers, evolutions } = state;
  const matches: PowerId[] = [];
  for (const id of evolutionsOfAct(state.act)) {
    const { partner } = EVOLUTIONS[id];
    if (evolutions[id]) {
      continue;
    }
    if (powers[id] && powers[partner]) {
      return [];
    }
    if (powers[id]) {
      matches.push(partner);
    } else if (powers[partner]) {
      matches.push(id);
    }
  }
  return matches;
}

/**
 * Picks powers to offer. Where players can only carry a few, one that makes a pair is always among
 * them until they have one: otherwise bad luck could fill their slots and rule out any evolution.
 */
export function pickPowersToOffer(count: number): PowerId[] {
  const available = offerablePowers();
  const picks: PowerId[] = [];
  const matches = matchingPowers().filter((id) => available.includes(id));
  if (currentAct().powerLimit && matches.length > 0) {
    const match = takeRandom(matches);
    available.splice(available.indexOf(match), 1);
    picks.push(match);
  }
  while (picks.length < count && available.length > 0) {
    picks.push(takeRandom(available));
  }
  // so that the matching one is not always the first card
  return picks.sort(() => random() - 0.5);
}
