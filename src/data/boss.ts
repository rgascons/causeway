/** The Drowned Bellringer's numbers. What he does is in enemies/boss-attacks.ts. */
import type { LeapType } from '../types/index.ts';

export const BOSS = {
  name: 'The Drowned Bellringer',
  /** For the middle of a sentence. */
  nameInText: 'the Drowned Bellringer',
  health: 52000,
  radius: 44,
  /** Size on screen. */
  scale: 1.75,
  speed: 100,
  arenaRadius: 430,

  // damage, before it is scaled to the point in the run
  contactDamage: 11,
  slamDamage: 15,
  shockwaveDamage: 10,
  chargeDamage: 17,
  bellDamage: 10,
  orbDamage: 5.5,

  // by phase
  /** Seconds he walks between two attacks. */
  walkSeconds: [1.1, 0.9, 0.7],
  /** Seconds he is stuck after an attack. */
  stuckSeconds: [1, 0.9, 0.8],
  /** How many of the drowned may be in the arena before he stops calling for more. */
  maxReinforcements: [12, 17, 22],
  reinforcementInterval: 5,

  /** Seconds he is stunned after running into a column, and the damage he takes meanwhile. */
  crashSeconds: 2.8,
  crashDamageMultiplier: 1.5,
};

export const BOSS_SLAM: LeapType = {
  name: 'boss slam',
  windUpSeconds: 0.75,
  airSeconds: 0.42,
  landingRadius: 135,
  height: 170,
};
