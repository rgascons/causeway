/** The ride on the last train: waves of monsters instead of maps. */
import type { YellowKind } from './ids.ts';

/** What can happen to the train while a wave attacks it. */
export type TwistId = 'bend' | 'beam';

/** A pack of blue elites, or a certain yellow one. */
export type WavePack = 'blue' | YellowKind;

export interface Wave {
  name: string;
  /** Shown when it begins. Explains what is new. */
  hint: string;
  /** Ordinary monsters that climb aboard, and how many of them may be there at once. */
  monsterCount: number;
  crowdSize: number;
  /** Elites that join them, spread over the wave. */
  packs: WavePack[];
  twists: TwistId[];
}

/** A bend in the track. Everything on the train slides to its outside. */
export interface Bend {
  /** The side everything slides to: 1 towards larger x, or -1. */
  side: number;
  /** Until the sliding begins, and then until it ends. */
  warningSeconds: number;
  slideSeconds: number;
}

/** A beam low over the track. The train passes under it from front to back. */
export interface Beam {
  y: number;
  /** The part of the train it reaches over. */
  startX: number;
  endX: number;
  /** Whether it has already come past the player. */
  hasPassedHero: boolean;
}

/** The moment after a wave in which everything on the ground flies to the player. */
export interface Magnet {
  /** Seconds since it began. */
  age: number;
  /** How much there was to collect. */
  dropCount: number;
  /** Until it is over, once everything has arrived. */
  restSeconds: number;
}

/** Everything about a ride that an ordinary run does not have. `state.stage` counts its waves. */
export interface Ride {
  /** Until the next wave begins. Only counts down between waves. */
  breakSeconds: number;
  isWaveRunning: boolean;
  /** Only right after a wave. The next break begins once it is over. */
  magnet: Magnet | null;
  /** Ordinary monsters of this wave that have not appeared yet. */
  monstersLeft: number;
  packsLeft: WavePack[];
  /** Climbing up right now, about to appear. */
  climbingCount: number;
  boardingCooldown: number;

  twistCooldown: number;
  /** How many twists this wave has had, which decides what comes next. */
  twistCount: number;
  bend: Bend | null;
  beams: Beam[];
  /** How long the player stays low after a dodge. Beams pass over them until then. */
  duckSeconds: number;
  /** Until a bend may shout about another monster that fell off. */
  shoutCooldown: number;
  /** How far the train has come, in map units. */
  distance: number;
}
