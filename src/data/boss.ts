/** The Drowned Bellringer's numbers. What he does is in enemies/boss-attacks.ts. */
import type { LeapType } from '../types/index.ts';

export const BOSS = {
  name: 'The Drowned Bellringer',
  /** For the middle of a sentence. */
  nameInText: 'the Drowned Bellringer',
  health: 38000,
  radius: 44,
  /** Size on screen. */
  scale: 1.75,
  speed: 125,
  arenaRadius: 516,
  /** How far from the middle its four columns stand. */
  columnDistance: 306,

  // damage, before it is scaled to the point in the run
  contactDamage: 16,
  slamDamage: 24,
  shockwaveDamage: 13,
  chargeDamage: 27,
  bellDamage: 17,
  orbDamage: 10,

  /** Half the width of the safe gap in a shockwave, in radians. */
  shockwaveGap: 0.6,

  // by phase
  /** Seconds he walks between two attacks. */
  walkSeconds: [0.5, 0.4, 0.25],
  /** Seconds he is stuck after an attack. */
  stuckSeconds: [0.65, 0.5, 0.4],
  /** How many slams and charges follow each other. */
  slamCounts: [2, 2, 3],
  chargeCounts: [1, 2, 3],
  /** Shockwaves from the last slam of a chain. The ones before it send one each. */
  lastSlamShockwaves: [1, 2, 2],
  bellCounts: [8, 11, 14],
  orbRingCounts: [2, 3, 3],
  /** How many of the drowned may be in the arena before he stops calling for more. */
  maxReinforcements: [24, 30, 36],
  /** How many climb out together. */
  reinforcementGroups: [8, 11, 14],
  reinforcementInterval: 4,

  /** Seconds he is stunned after running into a column, and the damage he takes meanwhile. */
  crashSeconds: 2.2,
  crashDamageMultiplier: 1.5,
};

export const BOSS_SLAM: LeapType = {
  name: 'boss slam',
  windUpSeconds: 0.75,
  airSeconds: 0.42,
  landingRadius: 135,
  height: 170,
};
