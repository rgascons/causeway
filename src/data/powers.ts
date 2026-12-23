/** Powers: names, icons and descriptions. What they do is in game/powers.ts. */
import type { Power, PowerId } from '../types/index.ts';

/** Wraps shapes in the SVG that all icons share. */
export function makeIcon(paths: string) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${paths}</svg>`;
}

export const POWERS: Record<PowerId, Power> = {
  bolt: {
    name: 'Ember bolt',
    color: '#ff9a4a',
    icon: makeIcon(
      '<path d="M3 21 12 8l4 4z" fill="#ff6b4a"/><circle cx="16" cy="8" r="5.5" fill="#ffc27a"/>',
    ),
    firstText: 'Shoots the nearest enemy.',
    rankText: (rank) => {
      if (rank % 3 === 0) {
        return 'One more bolt, more damage.';
      }
      return rank % 4 === 0 ? 'Bolts pierce one more enemy.' : 'More damage, fires faster.';
    },
  },
  scythes: {
    name: 'Circling scythes',
    color: '#e8efe9',
    icon: makeIcon(
      '<path d="M10 1a12 12 0 0 1 11 16A15 15 0 0 0 10 1z" fill="#fff" stroke="#fff" stroke-width="2" stroke-linejoin="round"/><path d="M14 23A12 12 0 0 1 3 7a15 15 0 0 0 11 16z" fill="#cfe0da" stroke="#cfe0da" stroke-width="2" stroke-linejoin="round"/>',
    ),
    firstText: 'Blades orbit you. They cut monsters, and orbs out of the air.',
    rankText: (rank) => (rank % 2 ? 'One more blade, more damage.' : 'More damage, wider orbit.'),
  },
  frost: {
    name: 'Frost pulse',
    color: '#9be8ff',
    icon: makeIcon(
      '<g stroke="#9be8ff" stroke-width="2.6" stroke-linecap="round"><path d="M12 2v20M3.5 7l17 10M20.5 7l-17 10"/></g>',
    ),
    firstText: 'A ring bursts from you, hurting and slowing enemies.',
    rankText: () => 'Bigger ring, more damage, more often.',
  },
  chain: {
    name: 'Arc chain',
    color: '#d7b6ff',
    icon: makeIcon('<path d="M14 1 5 13h6l-2 10L19 10h-6z" fill="#d7b6ff"/>'),
    firstText: 'Lightning jumps from enemy to enemy.',
    rankText: () => 'One more jump, more damage.',
  },
  bells: {
    name: 'Falling bells',
    color: '#ffd98a',
    icon: makeIcon(
      '<path d="M12 2c5 0 6 5 6 9l3 6H3l3-6c0-4 1-9 6-9z" fill="#e9b04f"/><circle cx="12" cy="20" r="2.5" fill="#ffd98a"/>',
    ),
    firstText: 'Church bells drop on groups of enemies.',
    rankText: (rank) =>
      rank % 3 === 0 ? 'One more bell, more damage.' : 'More damage, wider impact.',
  },
  burningWake: {
    name: 'Burning wake',
    color: '#ff7a3d',
    icon: makeIcon(
      '<path d="M12 2c1 5 7 7 7 13a7 7 0 0 1-14 0c0-3 2-4 3-7 2 1 3 2 3 4 1-3 2-6 1-10z" fill="#ff7a3d"/><path d="M12 21a4 4 0 0 1-4-4c0-2 2-3 4-6 1 3 4 4 4 6a4 4 0 0 1-4 4z" fill="#ffd23f"/>',
    ),
    firstText: 'Moving leaves fire behind you.',
    rankText: () => 'Hotter, larger, longer-lasting fire.',
  },
  smoke: {
    name: 'Censer smoke',
    color: '#b5dc62',
    icon: makeIcon(
      '<path d="M7 20c-4 0-6-3-5-6 1-2 3-3 5-2 0-4 3-6 6-5 1-3 5-4 7-1 3 0 3 4 1 6 2 4-1 8-5 8z" fill="#8fbf45"/><path d="M8 16c1-3 4-4 6-2M13 10c2-1 4 0 4 2" fill="none" stroke="#eaf7c4" stroke-width="2" stroke-linecap="round"/>',
    ),
    firstText: 'A cloud around you that hurts everything inside and makes it hit 26% weaker.',
    rankText: (rank) => {
      const damageText = rank % 2 ? 'more damage' : 'much more damage';
      const weakness = Math.round(22 + 3.5 * rank);
      return `Wider cloud, ${damageText}. Enemies inside hit ${weakness}% weaker.`;
    },
  },
  kegs: {
    name: 'Powder kegs',
    color: '#ffb04a',
    icon: makeIcon(
      '<path d="M6 7c0-2 12-2 12 0 2 4 2 9 0 13 0 2-12 2-12 0-2-4-2-9 0-13z" fill="#a8683a"/><path d="M5 10h14M5 17h14" stroke="#ffd98a" stroke-width="2.2"/><path d="M12 6c0-3 2-4 5-4" fill="none" stroke="#e8dcc4" stroke-width="1.8"/><circle cx="18" cy="2.5" r="2.2" fill="#ff8a2e"/>',
    ),
    firstAct: 2,
    firstText: 'You leave kegs behind. They blow up when a monster touches them.',
    rankText: (rank) => (rank % 4 === 0 ? 'One more keg each time.' : 'More damage, bigger blast.'),
  },
  pickaxes: {
    name: 'Pickaxes',
    color: '#cfd8e2',
    icon: makeIcon(
      '<path d="M5 21 15 8" stroke="#a8683a" stroke-width="3" stroke-linecap="round"/><path d="M4 7c5-5 12-5 17 1-4-1-6-1-8 0-3-2-5-2-9-1z" fill="#cfd8e2"/>',
    ),
    firstAct: 2,
    firstText: 'They fly through enemies and come back, so they hit twice.',
    rankText: (rank) =>
      rank % 3 === 0 ? 'One more pickaxe, more damage.' : 'More damage, thrown more often.',
  },
  lantern: {
    name: 'Lantern',
    color: '#fff3c4',
    icon: makeIcon(
      '<path d="M8 5a4 4 0 0 1 8 0" fill="none" stroke="#cfe0da" stroke-width="2"/><path d="M6 6h12l1 3H5zM5 19h14l-1 3H6z" fill="#8d949c"/><path d="M7 9h10v10H7z" fill="#fff3c4"/><path d="M12 11c2 2 2 5 0 6-2-1-2-4 0-6z" fill="#ff9a4a"/>',
    ),
    firstAct: 2,
    firstText: 'Monsters in your light burn a little, and take 14% more damage from everything.',
    rankText: (rank) =>
      `Wider light. Monsters in it take ${Math.round(9 + 5 * rank)}% more damage.`,
  },
};

/** Powers at this rank are no longer offered. */
export const MAX_POWER_RANK = 8;
