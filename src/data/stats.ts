/** Stat boosts, offered on odd levels. */
import type { Stat, StatId } from '../types/index.ts';

export const STATS: Record<StatId, Stat> = {
  damage: { name: 'Might', amount: 6, description: '+6% damage' },
  cooldown: { name: 'Haste', amount: 5, description: 'Powers recharge 5% faster' },
  area: { name: 'Reach', amount: 7, description: '+7% power size' },
  health: { name: 'Vigour', amount: 14, description: '+14 health, now and at maximum' },
  speed: { name: 'Stride', amount: 4, description: '+4% move speed' },
  critical: { name: 'Precision', amount: 4, description: '+4% chance of double damage' },
  armor: { name: 'Guard', amount: 1, description: 'Take 1 less damage per hit' },
  dodge: {
    name: 'Second step',
    amount: 1,
    isRare: true,
    description: 'Dodge twice before it needs to recharge',
  },
};
