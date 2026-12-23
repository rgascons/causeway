/** The order of maps, and the curses and boons a route can carry. */
import type { Boon, BoonId, Curse, CurseId } from '../types/index.ts';

export const CURSES: Record<CurseId, Curse> = {
  swift: { name: 'Restless dead', description: 'Monsters move 20% faster' },
  tough: { name: 'Thick hides', description: 'Monsters have 30% more health' },
  frail: { name: 'Open wounds', description: 'You take 25% more damage' },
  wither: { name: 'Withering', description: 'All healing is halved' },
  night: { name: 'Nightfall', description: 'You only see what is close to you' },
  zeal: { name: 'Zealous elites', description: 'Every elite has one more modifier' },
  heavy: { name: 'Leaden feet', description: 'Your dodge takes 60% longer to recharge' },
  choir: { name: 'Dark choir', description: 'Far more acolytes, casting twice as often' },
};

export const BOONS: Record<BoonId, Boon> = {
  wrath: { name: 'Wrath', description: '+30% damage', bonuses: { damage: 30 } },
  tempo: { name: 'Fervour', description: 'Powers recharge 25% faster', bonuses: { cooldown: 25 } },
  vast: { name: 'Vastness', description: '+35% power size', bonuses: { area: 35 } },
  wings: { name: 'Swift feet', description: '+15% move speed', bonuses: { speed: 15 } },
  gilt: { name: 'Gilded path', description: 'Double gold', bonuses: { gold: 100 } },
  wise: { name: 'Old wisdom', description: '+50% XP', bonuses: { xp: 50 } },
  balm: {
    name: 'Balm',
    description: 'Recover 1.5 health per second',
    bonuses: { regeneration: 1.5 },
  },
  luck: { name: 'Fat purses', description: 'Elites drop items twice as often' },
  light: { name: 'Weightless', description: 'Your dodge recharges twice as fast' },
};

/** Boons that would simply cancel a curse, and are never offered together with it. */
export const CONFLICTING_BOONS: Partial<Record<CurseId, BoonId[]>> = {
  heavy: ['light'],
  wither: ['balm'],
  frail: ['balm'],
  swift: ['wings'],
};

// Stages 0 to 2 are maps 1 to 3, stage 3 is the camp, and stages 4 and 5 are maps 4 and 5.
/** The act being played. There is only one so far. */
export const CURRENT_ACT = 1;

export const CAMP_STAGE = 3;
export const LAST_STAGE = 5;
export const MAP_COUNT = 5;

/** The map at a stage, counting from 0 and leaving out the camp. */
export function mapIndexOf(stage: number) {
  return stage > CAMP_STAGE ? stage - 1 : stage;
}

/** What the player sees, such as "Map 4". */
export function stageName(stage: number) {
  return stage === CAMP_STAGE ? 'Camp' : `Map ${mapIndexOf(stage) + 1}`;
}
