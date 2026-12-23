/** Items: small bonuses plus one effect that changes how you play. */
import type { Affix, AffixId, Item, Slot, SlotId, Special, SpecialId } from '../types/index.ts';
import { entriesOf } from '../core/utils.ts';
import { makeIcon } from './powers.ts';

export const AFFIXES: Record<AffixId, Affix> = {
  damage: { range: [6, 10], describe: (strength) => `+${strength}% damage` },
  cooldown: { range: [5, 8], describe: (strength) => `Powers recharge ${strength}% faster` },
  area: { range: [8, 14], describe: (strength) => `+${strength}% power size` },
  speed: { range: [4, 7], describe: (strength) => `+${strength}% move speed` },
  health: { range: [12, 22], describe: (strength) => `+${strength} max health` },
  critical: { range: [4, 8], describe: (strength) => `+${strength}% chance of double damage` },
  armor: { range: [1, 2], describe: (strength) => `Take ${strength} less damage per hit` },
  gold: { range: [15, 25], describe: (strength) => `+${strength}% gold` },
};

function formatPercent(fraction: number) {
  return `${Math.round(fraction * 100)}%`;
}

/** Every item has one of these. They are what changes how you play. */
export const SPECIAL_EFFECTS: Record<SpecialId, Special> = {
  fork: {
    prefix: 'Forking',
    requiredPower: 'bolt',
    strengths: [0.45, 0.8],
    describe: (strength) =>
      `Ember bolts split in two on hit, each half dealing ${formatPercent(strength)} damage`,
  },
  ignite: {
    prefix: 'Smouldering',
    strengths: [0.1, 0.2],
    describe: (strength) =>
      `Hits burn enemies for another ${formatPercent(strength * 5)} of the damage`,
  },
  volatile: {
    prefix: 'Volatile',
    strengths: [14, 26],
    describe: (strength) => `Slain enemies explode for ${strength} damage`,
  },
  echo: {
    prefix: 'Echoing',
    strengths: [0.15, 0.3],
    describe: (strength) => `Powers have a ${formatPercent(strength)} chance to fire twice`,
  },
  brittle: {
    prefix: 'Brittle',
    requiredPower: 'frost',
    strengths: [0.25, 0.5],
    describe: (strength) => `Slowed enemies take ${formatPercent(strength)} more damage`,
  },
  stride: {
    prefix: 'Thundering',
    strengths: [30, 55],
    describe: (strength) =>
      `Every few seconds of running releases a shockwave for ${strength} damage`,
  },
  spite: {
    prefix: 'Spiteful',
    strengths: [40, 75],
    describe: (strength) =>
      `When you are hurt, everything near you takes ${strength} damage and is thrown back`,
  },
  grit: {
    prefix: 'Desperate',
    strengths: [0.3, 0.55],
    describe: (strength) => `Below 40% health, powers recharge ${formatPercent(strength)} faster`,
  },
  toll: {
    prefix: 'Tolling',
    requiredPower: 'bells',
    strengths: [0.8, 1.5],
    describe: (strength) => `Falling bells stun enemies for ${strength} seconds`,
  },
  reap: {
    prefix: 'Reaping',
    requiredPower: 'scythes',
    strengths: [0.3, 0.6],
    describe: (strength) => `Enemies close to you take ${formatPercent(strength)} more damage`,
  },
  pall: {
    prefix: 'Shrouded',
    requiredPower: 'smoke',
    strengths: [0.4, 0.8],
    describe: (strength) =>
      `Each enemy in your smoke blocks ${strength} damage from every hit, up to 8`,
  },
  fleet: {
    prefix: 'Fleet',
    strengths: [1, 1],
    describe: () => 'Dodge twice before it needs to recharge',
  },
  harvest: {
    prefix: 'Grim',
    strengths: [6, 12],
    describe: (strength) => `Each elite you kill heals you for ${strength}`,
  },
  ruthless: {
    prefix: 'Ruthless',
    firstAct: 2,
    strengths: [0.5, 1],
    describe: (strength) =>
      `Monsters that miss you are stuck for twice as long. Stuck and stunned ones take ${formatPercent(strength)} more damage`,
  },
  blastproof: {
    prefix: 'Blastproof',
    firstAct: 2,
    strengths: [0.5, 1],
    describe: (strength) =>
      strength >= 1
        ? 'Powder carriers cannot hurt you, and their blasts hurt monsters twice as much'
        : `Blasts of powder carriers hurt you ${formatPercent(strength)} less, and monsters ${formatPercent(strength)} more`,
  },
  collapsing: {
    prefix: 'Collapsing',
    firstAct: 2,
    strengths: [60, 110],
    describe: (strength) =>
      `The ground caves in where you dodge from, for ${strength} damage and a short stun`,
  },
  gilded: {
    prefix: 'Gilded',
    firstAct: 2,
    strengths: [0.04, 0.08],
    describe: (strength) =>
      `Ordinary monsters have a ${formatPercent(strength)} chance to drop gold`,
  },
  plated: {
    prefix: 'Plated',
    firstAct: 2,
    strengths: [14, 8],
    describe: (strength) =>
      `An iron plate blocks one hit completely, and is back after ${strength} seconds`,
  },
};

export const ITEM_SLOTS: Record<SlotId, Slot> = {
  weapon: {
    nouns: ['Censer', 'Billhook', 'Rod'],
    icon: makeIcon('<path d="M4 20 17 7l-2-2 4-3 3 3-3 4-2-2L7 23z" fill="#cfe0da"/>'),
  },
  armor: {
    nouns: ['Coat', 'Mail', 'Habit'],
    icon: makeIcon('<path d="M7 3h10l5 5-4 3v11H6V11L2 8z" fill="#cfe0da"/>'),
  },
  ring: {
    nouns: ['Ring', 'Band', 'Seal'],
    icon: makeIcon(
      '<circle cx="12" cy="15" r="6.5" fill="none" stroke="#cfe0da" stroke-width="3"/><path d="m12 1 4 4-4 4-4-4z" fill="#cfe0da"/>',
    ),
  },
  amulet: {
    nouns: ['Charm', 'Rosary', 'Locket'],
    icon: makeIcon(
      '<path d="M4 2c0 8 4 11 8 11s8-3 8-11" fill="none" stroke="#cfe0da" stroke-width="2.4"/><circle cx="12" cy="17" r="5" fill="#cfe0da"/>',
    ),
  },
};

/** What the item's special effect does. */
export function describeEffect(item: Item) {
  return SPECIAL_EFFECTS[item.effect].describe(item.strength);
}

/** One line of HTML for the item's effect, and one for each of its bonuses. */
export function describeItem(item: Item) {
  return [
    `<b>${describeEffect(item)}</b>`,
    ...entriesOf(item.bonuses).map(([affixId, amount]) => AFFIXES[affixId].describe(amount)),
  ];
}
