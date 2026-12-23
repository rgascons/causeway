/** Making random items. */
import type { AffixId, Item, SpecialId } from '../types/index.ts';
import { keysOf, pickRandom, randomBetween, takeRandom } from '../core/utils.ts';
import { AFFIXES, ITEM_SLOTS, SPECIAL_EFFECTS } from '../data/items.ts';
import { state } from './state.ts';

/** How much larger the bonuses of yellow items are. */
const RARE_BONUS_MULTIPLIER = 1.3;

/** Yellow items have two different bonuses, and blue ones have one. */
function rollBonuses(isRare: boolean) {
  const bonuses: Partial<Record<AffixId, number>> = {};
  const availableAffixes = keysOf(AFFIXES);
  const count = isRare ? 2 : 1;
  for (let index = 0; index < count; index++) {
    const affixId = takeRandom(availableAffixes);
    const amount = randomBetween(...AFFIXES[affixId].range);
    bonuses[affixId] = Math.round(amount * (isRare ? RARE_BONUS_MULTIPLIER : 1));
  }
  return bonuses;
}

/** Whether an effect would be of any use to the player right now. */
function isEffectUseful(id: SpecialId) {
  const { requiredPower } = SPECIAL_EFFECTS[id];
  if (requiredPower && !state.powers[requiredPower]) {
    return false;
  }
  if (id === 'fleet' && state.stats.dodge) {
    return false; // both give a second dodge, and nobody can have three
  }
  return !Object.values(state.items).some((item) => item.effect === id);
}

/** Makes an item for the given slot, or for a random one. */
export function makeItem(isRare: boolean, slot = pickRandom(keysOf(ITEM_SLOTS))): Item {
  const bonuses = rollBonuses(isRare);
  const effect = pickRandom(keysOf(SPECIAL_EFFECTS).filter(isEffectUseful));
  const { prefix, strengths } = SPECIAL_EFFECTS[effect];
  const noun = pickRandom(ITEM_SLOTS[slot].nouns).toLowerCase();
  const [blueStrength, yellowStrength] = strengths;
  return {
    slot,
    isRare,
    bonuses,
    effect,
    strength: isRare ? yellowStrength : blueStrength,
    name: `${prefix} ${noun}`,
  };
}
