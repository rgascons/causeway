/**
 * Evolutions: a power at rank 5, plus its partner at any rank, can turn into something new.
 * What they do is in game/evolutions.ts.
 */
import type { Evolution, EvolutionId, PowerId } from '../types/index.ts';

/** The rank a power needs before it can evolve. */
export const EVOLUTION_RANK = 5;

/** Powers only evolve once the boss of this act has been defeated. */
export const EVOLUTION_UNLOCK_ACT = 1;

export const EVOLUTIONS: Record<EvolutionId, Evolution> = {
  bells: {
    partner: 'chain',
    name: 'Storm bells',
    description: 'Every bell that lands sends lightning out to everything around it.',
  },
  scythes: {
    partner: 'smoke',
    name: "Reaper's wheel",
    description: 'Your scythes grow huge, and monsters are dragged into your smoke.',
  },
  bolt: {
    partner: 'burningWake',
    name: 'Comets',
    description: 'Your bolts leave burning ground everywhere they fly.',
  },
  frost: {
    partner: 'bolt',
    name: 'Glass winter',
    description:
      'Your pulse freezes monsters solid. Slowed ones shatter into ice shards when they die.',
  },
  burningWake: {
    partner: 'kegs',
    name: 'Chain blast',
    description: 'Your fire sets off kegs. Their blasts are bigger, and leave more fire.',
  },
  chain: {
    partner: 'pickaxes',
    name: 'Lightning rods',
    description: 'Pickaxes stick in the ground for a while, and lightning jumps between them.',
  },
  smoke: {
    partner: 'lantern',
    name: "Will-o'-wisps",
    description: 'Three glowing clouds leave your smoke and hunt monsters on their own.',
  },
};

/** An evolution that a power is part of, whichever of the two evolves, and the other power. */
export function findEvolutionWith(power: PowerId) {
  const ids = Object.keys(EVOLUTIONS) as EvolutionId[];
  const id =
    ids.find((candidate) => candidate === power) ??
    ids.find((candidate) => EVOLUTIONS[candidate].partner === power);
  if (!id) {
    return null;
  }
  const { name, partner } = EVOLUTIONS[id];
  return { name, otherPower: id === power ? partner : id };
}
