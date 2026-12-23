/** The bosses' numbers. What they do is in enemies/bellringer.ts and enemies/foreman.ts. */
import type { Boss, BossId, LeapType } from '../types/index.ts';

export const BELLRINGER = {
  name: 'The Drowned Bellringer',
  /** For the middle of a sentence. */
  nameInText: 'the Drowned Bellringer',
  sprite: 'boss' as const,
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
  arrival: { name: 'boss slam', radius: 135, damage: 24 },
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

  colors: ['#7fd6c8', '#2f7f78'] as [string, string],
  hint: 'Lure his charge into a column to stun him',
  phaseTexts: ['He rings for the drowned', 'The last toll'] as [string, string],
  farewell: 'The bell falls silent',
};

export const BELLRINGER_SLAM: LeapType = {
  name: 'boss slam',
  windUpSeconds: 0.75,
  airSeconds: 0.42,
  landingRadius: 135,
  height: 170,
};

export const FOREMAN = {
  name: 'The Foreman',
  nameInText: 'the Foreman',
  sprite: 'foreman' as const,
  health: 12000,
  radius: 44,
  scale: 1.75,
  speed: 118,
  arenaRadius: 540,
  hasLamp: true,

  // damage, before it is scaled to the point in the run
  contactDamage: 16,
  arrival: { name: 'drill burst', radius: 135, damage: 24 },
  burstDamage: 26,
  chargeDamage: 29,
  rockDamage: 19,
  collapseDamage: 24,

  // by phase
  walkSeconds: [0.45, 0.35, 0.25],
  stuckSeconds: [0.65, 0.5, 0.4],
  /** How many bursts and charges follow each other. */
  burstCounts: [2, 3, 3],
  chargeCounts: [1, 2, 2],
  rockCounts: [10, 13, 16],
  /** The arena is this large once the floor has collapsed. */
  arenaRadii: [540, 455, 375],
  maxReinforcements: [20, 26, 30],
  reinforcementGroups: [7, 9, 11],
  reinforcementInterval: 4.5,

  /** Seconds he is stunned after falling into a hole, and the damage he takes meanwhile. */
  crashSeconds: 2.4,
  crashDamageMultiplier: 1.5,
  /** Seconds his lamp stays out after a blast of powder, and after falling into a hole. */
  lampOffAfterBlast: 8,
  lampOffAfterFall: 7,

  colors: ['#ffb04a', '#8a735c'] as [string, string],
  hint: 'Let the ironclads blow up in his light to put out his lamp',
  phaseTexts: ['The floor gives way', 'The last shift'] as [string, string],
  farewell: 'The drill falls silent',
};

/** Out of the ground, where a hole stays behind. */
export const FOREMAN_BURST: LeapType = {
  name: 'drill burst',
  windUpSeconds: 0.85,
  airSeconds: 0,
  landingRadius: 115,
  height: 0,
};

/** From there he jumps clear of the hole. This hurts nobody. */
export const FOREMAN_HOP: LeapType = {
  name: 'hop',
  windUpSeconds: 0,
  airSeconds: 0.36,
  landingRadius: 0,
  height: 90,
};

export const BOSSES: Record<BossId, Boss> = { bellringer: BELLRINGER, foreman: FOREMAN };
