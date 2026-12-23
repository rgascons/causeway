/** Monsters: health, speed and damage, their leaps, and who guards each gate. */
import type { EliteKind, Monster, MonsterKind, MonsterLeapType } from '../types/index.ts';

/** The boss's real numbers are in boss.ts. */
export const MONSTERS: Record<MonsterKind, Monster> = {
  grunt: { health: 14, speed: 80, damage: 7, radius: 15, xp: 1 },
  runner: { health: 9, speed: 132, damage: 5, radius: 12, xp: 1 },
  brute: { health: 60, speed: 62, damage: 13, radius: 24, xp: 5 },
  acolyte: { health: 18, speed: 74, damage: 8, radius: 14, xp: 2 },
  digger: { health: 20, speed: 78, damage: 8, radius: 15, xp: 2 },
  shieldbearer: { health: 28, speed: 58, damage: 9, radius: 19, xp: 4 },
  lampkeeper: { health: 22, speed: 84, damage: 6, radius: 14, xp: 4 },
  powderCarrier: { health: 20, speed: 92, damage: 7, radius: 15, xp: 2 },
  boss: { health: 1, speed: 100, damage: 11, radius: 44, xp: 0 },
};

/** Leaps by the monster that does them. `elite` is for yellow elites, whatever their kind. */
export const LEAP_TYPES: Record<
  'runner' | 'brute' | 'digger' | 'powderCarrier' | 'elite',
  MonsterLeapType
> = {
  runner: {
    name: 'runner leap',
    minDistance: 95,
    maxDistance: 250,
    windUpSeconds: 0.4,
    airSeconds: 0.34,
    landingRadius: 38,
    height: 46,
    damageMultiplier: 1.3,
    cooldownRange: [2.6, 4.6],
  },
  brute: {
    name: 'brute slam',
    minDistance: 70,
    maxDistance: 230,
    windUpSeconds: 0.5,
    airSeconds: 0.34,
    landingRadius: 88,
    height: 70,
    damageMultiplier: 1.35,
    cooldownRange: [4, 6.5],
  },
  /** Up out of the ground, right where it is. */
  digger: {
    name: 'digger burst',
    minDistance: 0,
    maxDistance: 150,
    windUpSeconds: 0.55,
    airSeconds: 0.16,
    landingRadius: 60,
    height: 34,
    damageMultiplier: 1.5,
    cooldownRange: [2.6, 4.4],
  },
  /** Does no damage itself: it blows up a moment after it lands. The mark shows the blast. */
  powderCarrier: {
    name: 'powder leap',
    minDistance: 60,
    maxDistance: 290,
    windUpSeconds: 0.45,
    airSeconds: 0.38,
    landingRadius: 115,
    height: 60,
    damageMultiplier: 0,
    cooldownRange: [1, 1],
  },
  elite: {
    name: 'elite leap',
    minDistance: 80,
    maxDistance: 320,
    windUpSeconds: 0.55,
    airSeconds: 0.4,
    landingRadius: 80,
    height: 95,
    damageMultiplier: 1.1,
    cooldownRange: [2.8, 4.4],
    chainWindUpSeconds: 0.34,
  },
};

type GuardPlan = [kind: EliteKind, modifierCount: number][];

/** The pack at each gate of each map. A boss replaces the last pack of the last map. */
export const GATE_GUARDS: GuardPlan[] = [
  [
    ['blue', 1],
    ['yellow', 1],
    ['blue', 2],
    ['yellow', 2],
  ],
  [
    ['yellow', 2],
    ['blue', 2],
    ['yellow', 2],
    ['yellow', 3],
  ],
  [
    ['blue', 2],
    ['yellow', 3],
    ['blue', 3],
    ['yellow', 3],
  ],
  [
    ['yellow', 3],
    ['blue', 3],
    ['yellow', 4],
    ['yellow', 4],
  ],
];
