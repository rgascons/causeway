/** Made-up players for the bot to be, so that every measurement means the same by "a player". */
import type { Upgrades } from '../../src/types/index.ts';
import { UPGRADES } from '../../src/data/upgrades.ts';
import type { BotOptions } from './options.ts';

/** Lets the bot get about as far as a person does in a whole run. See docs/balance.md. */
export const PLAYS_LIKE_A_PERSON: BotOptions = { damageForgiven: 0.5, dodgeChance: 0.7 };

/** After a few evenings, about when act 2 opens. */
export const SOME_UPGRADES: Upgrades = {
  damage: 2,
  health: 2,
  cooldown: 1,
  area: 1,
  speed: 1,
  regeneration: 1,
  secondWind: 1,
};

/** Someone who is about to beat act 2. */
export const MANY_UPGRADES: Upgrades = {
  damage: 3,
  health: 3,
  cooldown: 3,
  area: 3,
  speed: 2,
  regeneration: 2,
  secondWind: 1,
};

/** Someone who has nothing left to buy. */
export const ALL_UPGRADES = Object.fromEntries(
  Object.entries(UPGRADES).map(([id, { maxRank }]) => [id, maxRank]),
) as Upgrades;

export const UPGRADE_LEVELS = {
  'no upgrades': {},
  'some upgrades': SOME_UPGRADES,
  'many upgrades': MANY_UPGRADES,
  'all upgrades': ALL_UPGRADES,
};
