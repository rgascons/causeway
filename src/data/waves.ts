/** The waves of the last train. For now there are four, and only practice has them. */
import type { Wave } from '../types/index.ts';

/** The act whose monsters are aboard, and whose powers and items can be found. */
export const RIDE_ACT = 2;

export const WAVES: Wave[] = [
  {
    name: 'All aboard',
    hint: 'They climb up on both sides',
    monsterCount: 120,
    crowdSize: 34,
    packs: [],
    twists: [],
  },
  {
    name: 'Hold on tight',
    hint: 'Bends throw everything to one side. Let them fall, but stay off the edge',
    monsterCount: 150,
    crowdSize: 42,
    packs: ['blue', 'blue'],
    twists: ['bend'],
  },
  {
    name: 'Heads down',
    hint: 'Dodge as a beam reaches you, or stand where it does not',
    monsterCount: 180,
    crowdSize: 50,
    packs: ['blue', 'hauler'],
    twists: ['beam'],
  },
  {
    name: 'Full steam ahead',
    hint: 'Bends, beams, and company',
    monsterCount: 220,
    crowdSize: 58,
    packs: ['twin', 'blue', 'hauler'],
    twists: ['bend', 'beam'],
  },
];
