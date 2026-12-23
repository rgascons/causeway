/**
 * Permanent upgrades, bought between runs. Gold cannot be saved up, so no rank may cost more than
 * a single good run brings back.
 */
import type { Upgrade, UpgradeId } from '../types/index.ts';

export const UPGRADES: Record<UpgradeId, Upgrade> = {
  damage: { name: 'Might', amount: 15, maxRank: 5, basePrice: 250, description: '+15% damage' },
  health: { name: 'Vigour', amount: 25, maxRank: 5, basePrice: 200, description: '+25 health' },
  cooldown: {
    name: 'Haste',
    amount: 8,
    maxRank: 5,
    basePrice: 250,
    description: 'Powers recharge 8% faster',
  },
  area: { name: 'Reach', amount: 10, maxRank: 4, basePrice: 200, description: '+10% power size' },
  speed: { name: 'Stride', amount: 5, maxRank: 4, basePrice: 200, description: '+5% move speed' },
  regeneration: {
    name: 'Mending',
    amount: 0.4,
    maxRank: 4,
    basePrice: 200,
    description: 'Recover 0.4 more health per second',
  },
  gold: { name: 'Greed', amount: 25, maxRank: 4, basePrice: 200, description: '+25% gold' },
  xp: { name: 'Wisdom', amount: 12, maxRank: 4, basePrice: 250, description: '+12% XP' },
  headStart: {
    name: 'Head start',
    amount: 1,
    maxRank: 3,
    basePrice: 400,
    description: 'Choose one more power at the start',
  },
  secondWind: {
    name: 'Second wind',
    amount: 1,
    maxRank: 1,
    basePrice: 1500,
    description: 'Once per run, survive death at half health',
  },
};

/** The price of a rank, counting from 1: the base price times 1, 3, 6, 10 and 15. */
export function upgradeRankPrice(id: UpgradeId, rank: number) {
  return (UPGRADES[id].basePrice * rank * (rank + 1)) / 2;
}
