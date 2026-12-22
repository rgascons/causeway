// The order of maps, and the curses and boons a route can carry.

export const CURSE = {
  swift: { n: 'Restless dead', t: 'Monsters move 20% faster' }, tough: { n: 'Thick hides', t: 'Monsters have 30% more health' },
  frail: { n: 'Open wounds', t: 'You take 25% more damage' }, wither: { n: 'Withering', t: 'All healing is halved' },
  night: { n: 'Nightfall', t: 'You only see what is close to you' }, zeal: { n: 'Zealous elites', t: 'Every elite has one more modifier' },
  heavy: { n: 'Leaden feet', t: 'Your dodge takes 60% longer to recharge' }, choir: { n: 'Dark choir', t: 'Far more acolytes, casting twice as often' }
};

export const BOON = {
  wrath: { n: 'Wrath', t: '+30% damage', m: { dmg: 30 } }, tempo: { n: 'Fervour', t: 'Powers recharge 25% faster', m: { cd: 25 } },
  vast: { n: 'Vastness', t: '+35% power size', m: { area: 35 } }, wings: { n: 'Swift feet', t: '+15% move speed', m: { spd: 15 } },
  gilt: { n: 'Gilded path', t: 'Double gold', m: { gold: 100 } }, wise: { n: 'Old wisdom', t: '+50% XP', m: { xp: 50 } },
  balm: { n: 'Balm', t: 'Recover 1.5 health per second', m: { regen: 1.5 } }, luck: { n: 'Fat purses', t: 'Elites drop items twice as often' },
  light: { n: 'Weightless', t: 'Your dodge recharges twice as fast' }
};

export const CLASH = { heavy: ['light'], wither: ['balm'], frail: ['balm'], swift: ['wings'] }; // pairs that would cancel out

export const CAMP = 3, LAST = 5, MAPS = 5, mapOf = s => s > CAMP ? s - 1 : s, nameOf = s => s == CAMP ? 'Camp' : 'Map ' + (mapOf(s) + 1); // stages: maps 1-3, camp, maps 4-5

