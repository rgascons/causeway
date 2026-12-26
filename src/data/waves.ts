/**
 * The waves of the last train, and the ways between its stations. For now only practice has them.
 */
import type { Stretch, StretchId, Wave } from '../types/index.ts';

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
    givesItem: true,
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
    givesItem: true,
    endsAtStation: true,
  },
  {
    name: 'Lights out',
    hint: 'In a tunnel you only see what glows, and they drop from the ceiling',
    monsterCount: 210,
    crowdSize: 62,
    packs: ['blue', 'hauler'],
    twists: ['tunnel'],
  },
  {
    name: 'Blind corners',
    hint: 'Bends in the dark',
    monsterCount: 230,
    crowdSize: 70,
    packs: ['blue', 'twin', 'blue'],
    twists: ['tunnel', 'bend'],
    givesItem: true,
  },
  {
    name: 'Uninvited guests',
    hint: 'A second train brings a cannon. Cross over and blow it up',
    monsterCount: 240,
    crowdSize: 68,
    packs: ['blue', 'hauler', 'blue', 'brute'],
    twists: ['bend'],
    hasRival: true,
  },
  {
    name: 'Everything at once',
    hint: 'The next station is not far',
    monsterCount: 270,
    crowdSize: 74,
    packs: ['twin', 'blue', 'hauler', 'blue'],
    twists: ['beam', 'tunnel'],
    hasRival: true,
    givesItem: true,
    endsAtStation: true,
  },
  {
    name: 'Fire!',
    hint: 'The last wagon burns and will drop off. Do not be on it',
    monsterCount: 280,
    crowdSize: 84,
    packs: ['hauler', 'blue', 'brute'],
    twists: ['bend'],
    hasFire: true,
  },
  {
    name: 'Short train',
    hint: 'Less floor, same trouble',
    monsterCount: 290,
    crowdSize: 82,
    packs: ['blue', 'twin', 'blue'],
    twists: ['beam', 'bend'],
    givesItem: true,
  },
  {
    name: 'The last climb',
    hint: 'One more, and they are all coming',
    monsterCount: 330,
    crowdSize: 90,
    packs: ['hauler', 'blue', 'twin', 'blue', 'hauler'],
    twists: ['tunnel', 'bend', 'beam'],
    hasRival: true,
    endsAtStation: true,
  },
  {
    name: 'The end of the line',
    hint: '',
    monsterCount: 0,
    crowdSize: 0,
    packs: [],
    twists: [],
    isFinale: true,
  },
];

/** What the signs at its stations say, in order. */
export const STATION_NAMES = ['Halfway Halt', 'Cinder Gap', 'Last Stop'];

export const STRETCHES: Record<StretchId, Stretch> = {
  calm: {
    name: 'The valley line',
    description: 'The long way round, through quiet country',
    reward: 'Get 40% of your health back now',
    monsterShare: 1,
    crowdShare: 1,
    twistPauseShare: 1,
    picksPerWave: 1,
    healShare: 0.4,
  },
  wild: {
    name: 'The cliff line',
    description: 'Steep, crooked, and closed for good reasons',
    cost: '25% more monsters, and trouble comes far more often',
    reward: 'Two powers after every wave',
    monsterShare: 1.25,
    crowdShare: 1.2,
    twistPauseShare: 0.6,
    picksPerWave: 2,
    healShare: 0,
  },
};
