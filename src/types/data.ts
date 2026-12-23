/** The shape of the tables in src/data/. */
import type { BonusId, BossId, HordeMixId, MapTileId, PowerId, Range } from './ids.ts';
import type { ObstacleKind, SceneryKind } from './map.ts';

export interface Power {
  name: string;
  color: string;
  /** SVG. */
  icon: string;
  /** The first act it appears in. Act 1 unless this is given. */
  firstAct?: number;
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

/** A zone with its own places and monsters. A run crosses one act. */
export interface Act {
  name: string;
  description: string;
  /** The places its maps can have. */
  tiles: MapTileId[];
  monsters: HordeMixId;
  mapCount: number;
  /** The camp comes after this many maps. */
  mapsBeforeCamp: number;
  /** Waits at the end of the last map. */
  boss: BossId;
  /** How many powers a player can carry. Any number unless this is given. */
  powerLimit?: number;
  /** Monsters are as strong at its start as they are this many maps into act 1. */
  startProgress: number;
  /** Shown when the player stays in one place for too long. */
  lingerWarning: string;
}

/** What every boss has. The rest of their numbers belong to their own attacks. */
export interface Boss {
  name: string;
  /** For the middle of a sentence. */
  nameInText: string;
  sprite: 'boss' | 'foreman';
  health: number;
  radius: number;
  /** Size on screen. */
  scale: number;
  speed: number;
  arenaRadius: number;
  /** How far from the middle of the arena its columns stand, if it has any. */
  columnDistance?: number;
  /** Monsters in the light of his lamp are hard to hurt, and so is he. */
  hasLamp?: boolean;

  /** Damage of touching him, before it is scaled to the point in the run. */
  contactDamage: number;
  /** How he arrives in the arena. */
  arrival: { name: string; radius: number; damage: number };
  /** The damage he takes while he is stunned, compared to usual. */
  crashDamageMultiplier: number;

  // by phase
  /** Seconds he walks between two attacks. */
  walkSeconds: number[];
  /** Seconds he is stuck after an attack. */
  stuckSeconds: number[];
  /** How many monsters may be in the arena before he stops calling for more. */
  maxReinforcements: number[];
  /** How many come together. */
  reinforcementGroups: number[];
  reinforcementInterval: number;

  /** Of rings and sparks around him. */
  colors: [light: string, dark: string];
  /** Shown when the fight starts. */
  hint: string;
  /** Shown when the second and the third phase start. */
  phaseTexts: [string, string];
  /** Shown when he falls. */
  farewell: string;
}

export interface HeroClass {
  name: string;
  description: string;
  /** The power every run with this class begins with. It is always part of an evolution. */
  startingPower: PowerId;
  /** Gold that unlocks it for good. Free ones cost 0. */
  price: number;
  /** The first act it can play, and that has to be open to buy it. Act 1 unless this is given. */
  firstAct?: number;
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
  /** The first act it is found in. Act 1 unless this is given. */
  firstAct?: number;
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
  floorPattern: 'slab' | 'check' | 'plate' | 'hex' | 'leaf' | 'rubble' | 'planks';
  pathHalfWidth: number;
  /** How sharply the path turns, in radians. */
  bendRange?: Range;
  /** How much wider the path is at its corners. Every third one is always wide. */
  cornerMargin?: number;
  obstaclesPerCorner: number;
  /** Attempts to place more of them along each stretch between two corners. */
  obstaclesPerSegment?: number;
  obstacleKinds: ObstacleKind[];
  /** Whether molten metal runs across the path. */
  hasStreams?: boolean;
  /** Share of the ambushes that come from ahead. Three in four unless this is given. */
  ambushesFromAhead?: number;
  /** Whether rows of columns stand along the path. */
  hasColumnRows?: boolean;
  /** Tall things beside the path. */
  sceneryKinds: SceneryKind[];

  /** Two for the pads, and one for their shadow. */
  lilyPadColors: string[];
  /** Underground there are flat rocks instead of lily pads. */
  isUnderground?: boolean;
  /** Top and bottom of the background. */
  waterColors: string[];
  tileColors: string[];
  /** Of the specks in some floors. */
  fleckColor?: string;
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
