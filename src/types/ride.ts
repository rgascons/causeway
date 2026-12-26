/** The ride on the last train: waves of monsters instead of maps. */
import type { Circle, HordeKind, YellowKind } from './ids.ts';

/** What can happen to the train while a wave attacks it. */
export type TwistId = 'bend' | 'beam' | 'tunnel';

/** The two ways that lead on from a station. */
export type StretchId = 'calm' | 'wild';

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
  /** A second train docks once during it. */
  hasRival?: boolean;
  /** The last wagon burns and drops off once during it. */
  hasFire?: boolean;
  /** No wave at all, but both bosses at the end of the line. */
  isFinale?: boolean;
  /** Its last pack drops an item for certain. */
  givesItem?: boolean;
  /** The train stops when it is over. */
  endsAtStation?: boolean;
}

/** What the player can choose at a station. It lasts until the next one. */
export interface Stretch {
  name: string;
  description: string;
  cost?: string;
  reward: string;
  /** Compared to what the waves say. */
  monsterShare: number;
  crowdShare: number;
  /** Seconds between two twists, compared to usual. */
  twistPauseShare: number;
  /** Powers to choose after every wave. */
  picksPerWave: number;
  /** Share of their health the player gets back right away. */
  healShare: number;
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

/** Two arches over the track, with the dark between them. The first one is at `entryY`. */
export interface Tunnel {
  entryY: number;
  exitY: number;
}

/** A group on the second train. */
export interface RivalCrew {
  /** What it looks like, and how many they are. A pack shows only its leader. */
  kind: HordeKind;
  count: number;
  isPack?: boolean;
  /** Stays on its train, instead of leaping across. */
  isGuard?: boolean;
  /** Where on its train they stand, from its middle. */
  y: number;
  /** Lets them appear once they have landed. */
  appear: (x: number, y: number) => void;
}

/** A cannonball on its way. */
export interface Shell extends Circle {
  secondsLeft: number;
  totalSeconds: number;
}

export interface RivalTrain {
  phase: 'arriving' | 'docked' | 'warning' | 'leaving';
  secondsLeft: number;
  /** Its middle. */
  y: number;
  /** Those who have not left it yet. */
  crews: RivalCrew[];
  jumpCooldown: number;
  hasCannon: boolean;
  /** Where planks connect it, which depends on how long the train still is. */
  planks: number[];
  cannonCooldown: number;
  /** How long the player has stood beside the cannon. */
  chargeSeconds: number;
  shells: Shell[];
}

/** A group in the air between both trains, and where it will land. */
export interface Jumper {
  crew: RivalCrew;
  fromX: number;
  fromY: number;
  x: number;
  y: number;
  radius: number;
  secondsLeft: number;
  totalSeconds: number;
}

/** The fire on the last wagon, until that drops off. */
export interface WagonFire {
  secondsLeft: number;
  flameCooldown: number;
}

export interface StationStop {
  phase: 'braking' | 'waiting' | 'departing';
  /** What its sign says. */
  name: string;
  /** The middle of its platform. */
  y: number;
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
  tunnel: Tunnel | null;
  rival: RivalTrain | null;
  /** Whether the second train has already been there in this wave. */
  hasRivalCome: boolean;
  /** Whether a wagon has already burned in this wave. */
  hasBurned: boolean;
  jumpers: Jumper[];
  station: StationStop | null;
  wagonFire: WagonFire | null;
  /** How many wagons are left, and how far behind the lost one is. */
  wagonCount: number;
  looseWagon: { distance: number; speed: number } | null;
  /** What the player chose at the last station. */
  stretch: StretchId | null;
  /** How fast the train goes, from 0 to 1. */
  speedShare: number;
  /** How long the player stays low after a dodge. Beams pass over them until then. */
  duckSeconds: number;
  /** Until a bend may shout about another monster that fell off. */
  shoutCooldown: number;
  /** How far the train has come, in map units. */
  distance: number;
}
