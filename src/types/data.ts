/** The shape of the tables in src/data/. */
import type { BonusId, EvolutionId, PowerId, Range } from './ids.ts';
import type { ObstacleKind, SceneryKind } from './map.ts';

export interface Power {
  name: string;
  color: string;
  /** SVG. */
  icon: string;
  /** What its card says when it is new. */
  firstText: string;
  /** What its card says about reaching the given rank. */
  rankText: (rank: number) => string;
}

export interface Evolution {
  /** The power that has to be owned as well. */
  partner: PowerId;
  name: string;
  description: string;
}

/** How long an act is. */
export interface Act {
  mapCount: number;
  /** The camp comes after this many maps. */
  mapsBeforeCamp: number;
}

export interface HeroClass {
  name: string;
  description: string;
  /** The power every run with this class begins with. It can always evolve. */
  startingPower: EvolutionId;
  /** Banked gold that unlocks it for good. Free ones cost 0. */
  price: number;
}

export interface Affix {
  /** The least and the most a blue item gives. */
  range: Range;
  describe: (amount: number) => string;
}

export interface Special {
  /** First word of the item's name. */
  prefix: string;
  /** Only offered to players who own this power. */
  requiredPower?: PowerId;
  /** Strength on a blue and on a yellow item. */
  strengths: [blue: number, yellow: number];
  describe: (strength: number) => string;
}

export interface Slot {
  /** Last words of the item's name. */
  nouns: string[];
  /** SVG. */
  icon: string;
}

export interface Stat {
  name: string;
  /** What each pick adds. */
  amount: number;
  /** Not part of the usual choices. */
  isRare?: boolean;
  description: string;
}

export interface Upgrade {
  name: string;
  /** What each rank adds. */
  amount: number;
  maxRank: number;
  /** Price of the first rank. */
  basePrice: number;
  description: string;
}

export interface Modifier {
  name: string;
  color: string;
}

export interface Curse {
  name: string;
  description: string;
}

export interface Boon {
  name: string;
  description: string;
  bonuses?: Partial<Record<BonusId, number>>;
}

export interface Monster {
  health: number;
  /** Map units per second. */
  speed: number;
  damage: number;
  radius: number;
  xp: number;
}

export interface Tileset {
  name: string;
  description: string;
  floorPattern: 'slab' | 'check' | 'plate' | 'hex' | 'leaf';
  pathHalfWidth: number;
  /** How sharply the path turns, in radians. */
  bendRange?: Range;
  obstaclesPerCorner: number;
  obstacleKinds: ObstacleKind[];
  /** Whether rows of columns stand along the path. */
  hasColumnRows?: boolean;
  /** Tall things beside the path. */
  sceneryKinds: SceneryKind[];

  /** Two for the pads, and one for their shadow. */
  lilyPadColors: string[];
  /** Top and bottom of the background. */
  waterColors: string[];
  tileColors: string[];
  /** Shows between the tiles. */
  groutColor: string;
  /** The side of the path from the bottom up, and then its rim. */
  slabColors: string[];
  archColor: string;

  /** The painted floor and a picture of it, made the first time they are needed. */
  cachedPattern?: CanvasPattern;
  previewUrl?: string;
}

/** A jump that is marked on the ground: wind up, fly, land. */
export interface LeapType {
  /** What the run log calls it. */
  name: string;
  windUpSeconds: number;
  airSeconds: number;
  /** Everything this close to where it lands is hit. */
  landingRadius: number;
  /** How high it goes. */
  height: number;
}

export interface MonsterLeapType extends LeapType {
  /** How far from the player it can start. */
  minDistance: number;
  maxDistance: number;
  damageMultiplier: number;
  /** Seconds until the monster may leap again. */
  cooldownRange: Range;
  /** Wind-up of the later leaps in a chain. Without it the monster does not chain. */
  chainWindUpSeconds?: number;
}
