/** The settings of the bot. */
import type { ClassId, Powers, Upgrades } from '../../src/types/index.ts';

/** How the bot starts, and how well it plays. Everything is optional. */
export interface BotOptions {
  classId?: ClassId;
  /** Act 1 unless this is given. */
  act?: number;
  /** Start at the boss, or at the camp, with a sample build. */
  startsAtBoss?: boolean;
  startsAtCamp?: boolean;
  /** Ride the last train instead of crossing an act. */
  ridesTrain?: boolean;
  /** Begin that ride at one of its stations, counted from 1, with a sample build. */
  startsAtStation?: number;
  /** Fight the boss with the busted build. */
  isBusted?: boolean;
  /** Permanent upgrades, and powers to start with. */
  upgrades?: Upgrades;
  powers?: Powers;
  /** Set to false to play like someone who has not beaten the first boss yet. */
  canEvolve?: boolean;

  /** Share of all damage that is given back, from 0 to 1. Makes up for what the bot cannot do. */
  damageForgiven?: number;
  /** Chance to dodge an attack in time. */
  dodgeChance?: number;
  /** Chance in every tick to duck under a beam that is about to hit. */
  duckChance?: number;
  /** Chance to notice each of the boss's warnings at all. */
  noticeChance?: number;
  /** Take next to no damage from the first boss's orbs. People dodge them far better than the bot. */
  avoidsOrbs?: boolean;
  /** Fight up close. */
  staysClose?: boolean;
  /** Always heal when a level-up offers it. */
  alwaysHeals?: boolean;
  /** Powers and stats to pick whenever they are offered, best first. */
  favorites?: string[];
}
