// Powers: names, icons and descriptions. What they do is in casting.js.

export const svg = p => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;

export const POW = {
  bolt: {
    n: 'Ember bolt', c: '#ff9a4a', i: svg('<path d="M3 21 12 8l4 4z" fill="#ff6b4a"/><circle cx="16" cy="8" r="5.5" fill="#ffc27a"/>'),
    first: 'Shoots the nearest enemy.', up: r => r % 3 == 0 ? 'One more bolt, more damage.' : r % 4 == 0 ? 'Bolts pierce one more enemy.' : 'More damage, fires faster.'
  },
  blades: {
    n: 'Circling scythes', c: '#e8efe9', i: svg('<path d="M10 1a12 12 0 0 1 11 16A15 15 0 0 0 10 1z" fill="#fff" stroke="#fff" stroke-width="2" stroke-linejoin="round"/><path d="M14 23A12 12 0 0 1 3 7a15 15 0 0 0 11 16z" fill="#cfe0da" stroke="#cfe0da" stroke-width="2" stroke-linejoin="round"/>'),
    first: 'Blades orbit you. They cut monsters, and orbs out of the air.', up: r => r % 2 ? 'One more blade, more damage.' : 'More damage, wider orbit.'
  },
  frost: {
    n: 'Frost pulse', c: '#9be8ff', i: svg('<g stroke="#9be8ff" stroke-width="2.6" stroke-linecap="round"><path d="M12 2v20M3.5 7l17 10M20.5 7l-17 10"/></g>'),
    first: 'A ring bursts from you, hurting and slowing enemies.', up: () => 'Bigger ring, more damage, more often.'
  },
  chain: {
    n: 'Arc chain', c: '#d7b6ff', i: svg('<path d="M14 1 5 13h6l-2 10L19 10h-6z" fill="#d7b6ff"/>'),
    first: 'Lightning jumps from enemy to enemy.', up: () => 'One more jump, more damage.'
  },
  stars: {
    n: 'Falling bells', c: '#ffd98a', i: svg('<path d="M12 2c5 0 6 5 6 9l3 6H3l3-6c0-4 1-9 6-9z" fill="#e9b04f"/><circle cx="12" cy="20" r="2.5" fill="#ffd98a"/>'),
    first: 'Church bells drop on groups of enemies.', up: r => r % 3 == 0 ? 'One more bell, more damage.' : 'More damage, wider impact.'
  },
  wake: {
    n: 'Burning wake', c: '#ff7a3d', i: svg('<path d="M12 2c1 5 7 7 7 13a7 7 0 0 1-14 0c0-3 2-4 3-7 2 1 3 2 3 4 1-3 2-6 1-10z" fill="#ff7a3d"/><path d="M12 21a4 4 0 0 1-4-4c0-2 2-3 4-6 1 3 4 4 4 6a4 4 0 0 1-4 4z" fill="#ffd23f"/>'),
    first: 'Moving leaves fire behind you.', up: () => 'Hotter, larger, longer-lasting fire.'
  }
};

POW.smoke = {
  n: 'Censer smoke', c: '#b5dc62', i: svg('<path d="M7 20c-4 0-6-3-5-6 1-2 3-3 5-2 0-4 3-6 6-5 1-3 5-4 7-1 3 0 3 4 1 6 2 4-1 8-5 8z" fill="#8fbf45"/><path d="M8 16c1-3 4-4 6-2M13 10c2-1 4 0 4 2" fill="none" stroke="#eaf7c4" stroke-width="2" stroke-linecap="round"/>'),
  first: 'A cloud around you that hurts everything inside and makes it hit 26% weaker.', up: r => `Wider cloud, ${r % 2 ? '' : 'much '}more damage. Enemies inside hit ${Math.round(22 + 3.5 * r)}% weaker.`
};
export const MAXR = 8;
