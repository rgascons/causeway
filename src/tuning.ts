import { clamp } from './core/utils.ts';

/**
 * The numbers worth playing with. Changing one here is safe: nothing else depends on its value.
 *
 * "Progress" is measured in maps: 0 at the start of the act, 4 at its end.
 */
export const TUNING = {
  // ---------- the player ----------
  /** Map units per second. */
  playerSpeed: 190,
  playerHealth: 100,
  /** Health recovered per second. */
  playerRegeneration: 0.35,
  /** Drops closer than this fly to the player. */
  pickupRadius: 95,
  /** Every hit on the player is multiplied by this. */
  playerDamageMultiplier: 1.45,
  /** Seconds between burns while standing in fire. */
  burnInterval: 0.65,

  // ---------- the dodge ----------
  dodgeSeconds: 0.2,
  dodgeSpeed: 700,
  dodgeCooldown: 2.5,
  /** The most dodges a player can hold, whatever they own. */
  maxDodges: 2,
  /** Chance that a stat choice offers a second dodge. */
  secondDodgeChance: 0.08,

  // ---------- levels ----------
  /** XP to go from this level to the next. */
  xpNeeded: (level: number) =>
    Math.round(level * 3 + 4.8 * Math.min(level, 10) ** 2 + Math.max(0, level - 10) * 40),
  /** Later maps give more XP per kill. */
  mapXpMultiplier: (mapIndex: number) => 1 + mapIndex * 0.9,
  /** Below this share of health, a level-up also offers to heal. */
  healOfferBelow: 0.5,
  /** The share of health that offer restores. */
  healOfferShare: 0.5,

  // ---------- maps and the horde ----------
  /** Path segments per map. There is one gate for every three. */
  segmentsPerMap: 12,
  /** The most ordinary monsters awake at once. */
  maxHorde: 110,
  /** How many should be awake at once. */
  hordeSize: (progress: number) => 13 + progress * 54,
  /** Monsters waiting ahead in each zone. A zone is the stretch between two gates. */
  waitingEnemies: (zone: number) => 52 + zone * 12,
  /** Monsters held back in each zone to ambush the player. */
  ambushEnemies: (zone: number) => 26 + zone * 12,
  enemyHealthScale: (progress: number) => 1 + progress * 1.4 + Math.max(0, progress - 1) * 1.3,
  enemyDamageScale: (progress: number) =>
    1 + 0.5 * Math.min(progress, 1.5) + 0.2 * Math.max(0, progress - 1.5),
  /** Seconds without progress before the drowned rise. */
  lingerLimit: 35,

  // ---------- the last train ----------
  /** How far into an act a wave counts as, in maps. The waves count from 0. */
  waveProgress: (wave: number) =>
    Math.min(wave, 3) * 0.8 + clamp(wave - 3, 0, 4) * 0.6 + Math.max(0, wave - 7) * 0.8,
  /** The same for the bosses at its end, whose own health is fixed. */
  finaleProgress: 4.2,

  // ---------- monsters' attacks ----------
  /** Monsters that may be leaping at once, and seconds between two starting. */
  maxLeapers: 4,
  leapInterval: 0.22,
  /** How long a leap that misses leaves the monster stuck. */
  missStunSeconds: 0.6,
  /** Acolytes that may be casting at once. */
  maxCasters: 2,
  orbSpeed: 215,

  // ---------- elites ----------
  /** Health scale of each gate's guards on the first map. */
  firstMapGuardLevels: [0.5, 0.8, 1.5, 2.2],
  /** After that, guards have this share of the usual health scale. */
  guardHealthShare: 1,
  /** Elite packs that may roam in each zone, besides the guards. */
  roamingPacksPerZone: 2,
  /** The spawn director saves up credits and spends them on roaming packs. */
  bluePackPrice: 30,
  yellowPackPrice: 44,
  directorCreditRate: (progress: number) => 1 + progress * 0.7,
  /** After this many seconds without a pack, the next one is free. */
  maxSecondsWithoutPack: 45,
  /** Chance that a slain pack drops an item. */
  itemChance: 0.25,

  // ---------- the camp store ----------
  powerPrice: (rank: number) => 1000 + rank * 50,
  gamblePrice: (gamblesSoFar: number) => 600 + gamblesSoFar * 300,
  rerollPrice: 120,
};
