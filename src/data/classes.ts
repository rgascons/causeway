/**
 * Classes: who the player is on this run. They differ only in the power they begin with, which is
 * always part of an evolution, and in how they look. See draw/hero-painters.ts for the looks.
 * They are offered in this order.
 */
import type { ClassId, HeroClass } from '../types/index.ts';

export const CLASSES: Record<ClassId, HeroClass> = {
  lamplighter: {
    name: 'Lamplighter',
    description: 'Keeps the last flame on the causeway, and is not afraid to throw it.',
    startingPower: 'bolt',
    price: 0,
  },
  reaper: {
    name: 'Reaper',
    description: 'Came for the harvest. Prefers to work up close.',
    startingPower: 'scythes',
    price: 650,
  },
  winterling: {
    name: 'Winterling',
    description: 'Walks in a cold that never quite left.',
    startingPower: 'frost',
    price: 650,
  },
  ringer: {
    name: 'Ringer',
    description: 'Learned the bells from the one who drowned.',
    startingPower: 'bells',
    price: 950,
  },
  sapper: {
    name: 'Sapper',
    description: 'Never leaves a place the way it was. Walk ahead, not behind.',
    startingPower: 'kegs',
    price: 1450,
    firstAct: 2,
  },
  delver: {
    name: 'Delver',
    description: 'Threw a pickaxe in anger once. It came back.',
    startingPower: 'pickaxes',
    price: 1450,
    firstAct: 2,
  },
  canary: {
    name: 'Canary',
    description: 'Goes in first, so that the others know. Has never been wrong.',
    startingPower: 'lantern',
    price: 1450,
    firstAct: 2,
  },
};

/** Free for everyone. Stands on the start screen, and is suggested first. */
export const DEFAULT_CLASS: ClassId = 'lamplighter';

/** Whether a class can play an act. Those from the mines never go back up to the causeway. */
export function canPlayAct(id: ClassId, act: number) {
  return act >= (CLASSES[id].firstAct ?? 1);
}
