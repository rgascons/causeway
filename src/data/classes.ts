/**
 * Classes: who the player is on this run. They differ only in the power they begin with, which is
 * always one that can evolve, and in how they look. See draw/hero-painters.ts for the looks.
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
};

/** Free for everyone. Stands on the start screen, and is suggested first. */
export const DEFAULT_CLASS: ClassId = 'lamplighter';
