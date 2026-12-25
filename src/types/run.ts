/** The state of a run. */
import type {
  BossFight,
  DelayedAction,
  Drop,
  Effect,
  Enemy,
  FirePatch,
  FloatingText,
  Hero,
  Keg,
  Orb,
  Pickaxe,
  Shot,
  Telegraph,
  Wisp,
} from './entities.ts';
import type {
  AffixId,
  BoonId,
  ClassId,
  CurseId,
  EliteKind,
  EvolutionId,
  PowerId,
  SlotId,
  SpecialId,
  StatId,
  Tally,
  TileId,
  UpgradeId,
} from './ids.ts';
import type { GameMap } from './map.ts';
import type { Ride } from './ride.ts';
import type { RunRecord } from './saves.ts';

export interface Item {
  slot: SlotId;
  /** Yellow items are rare, and blue ones are not. */
  isRare: boolean;
  name: string;
  bonuses: Partial<Record<AffixId, number>>;
  effect: SpecialId;
  /** Strength of the effect. */
  strength: number;
  /** Came from the run before, and cannot be kept again. */
  wasKept?: boolean;
}

export type Items = Partial<Record<SlotId, Item>>;
/** A rank for each power owned. */
export type Powers = Partial<Record<PowerId, number>>;
/** How often each stat was picked. */
export type Stats = Partial<Record<StatId, number>>;
/** A rank for each permanent upgrade owned. */
export type Upgrades = Partial<Record<UpgradeId, number>>;

/** The player's totals, plus the strength of each special effect they wear. */
export interface Totals extends Partial<Record<SpecialId, number>> {
  // these are multipliers, where 1 changes nothing
  damage: number;
  cooldown: number;
  area: number;
  speed: number;
  gold: number;
  xp: number;

  maxHealth: number;
  /** From 0 to 1. */
  criticalChance: number;
  /** Taken off every hit. */
  armor: number;
  /** Health per second. */
  regeneration: number;
  maxDodges: number;
}

export interface Route {
  tile: TileId;
  curse?: CurseId;
  boon?: BoonId;
}

/** A ready-made player, for practice. */
export interface Build {
  classId: ClassId;
  level: number;
  gold: number;
  powers: Powers;
  items: Items;
  health: number;
  stats: Stats;
  /** Evolved from the start, even if the player has not unlocked evolutions yet. */
  evolutions?: EvolutionId[];
  /** Far beyond what a run can give, so it does not earn gold. */
  isBusted?: boolean;
}

export interface PowerOffer {
  power: PowerId;
  isSold: boolean;
}

/** What each key or button does in the open dialog. */
export type Actions = Record<string, () => void>;

/** How busy a map was. */
export interface Pace {
  killsPerSecond: number;
  /** Share of the time with hardly any kills. */
  quietPercent: number;
  /** Share of the time with a yellow elite awake. */
  yellowPercent: number;
  /** Seconds. */
  longestRewardGap: number;
  /** In the map's first minute. */
  openingKillsPerSecond: number;
}

/** What is counted during a map to work out its pace. */
export interface PaceCounters {
  samples: number;
  quietSamples: number;
  yellowSeconds: number;
  /** Kills in the run when the map began. */
  startKills: number;
  lastRewardAt: number;
  longestRewardGap: number;
  /** Kills on this map at each sample. */
  killHistory: number[];
}

/** One finished map, for the result screen. */
export interface MapSummary {
  pace: Pace;
  name: string;
  seconds: number;
  levelsGained: number;
  averageGateFight: number;
}

/** The whole current run. */
export interface RunState {
  /** Seconds played. */
  time: number;
  isOver: boolean;
  hero: Hero;
  totals: Totals;
  map: GameMap;
  /** Only on the last train. */
  ride: Ride | null;

  // ---------- dialogs ----------
  /** Actions of the open dialog. The game stands still while there is one. */
  dialogActions: Actions | null;
  /** Screens that show the bank, and so have to follow it: 'start' or 'upgrades'. */
  openScreen: string;
  isShopOpen: boolean;
  /** What the open level-up offers, in order. */
  choices: string[] | null;
  /** What the open route choice offers, in order. */
  routeOffers: Route[] | null;
  /** Choices that still have to be shown. */
  pendingLevelUps: number;
  pendingItems: Item[];
  startingPicks: number;
  /** Powers that were earned by clearing a wave. */
  bonusPicks: number;

  // ---------- what the player owns ----------
  classId: ClassId;
  level: number;
  xp: number;
  /** XP from this level to the next. */
  xpNeeded: number;
  gold: number;
  goldSpent: number;
  powers: Powers;
  evolutions: Partial<Record<EvolutionId, boolean>>;
  items: Items;
  stats: Stats;
  upgrades: Upgrades;
  /** How often the player can still survive a deadly hit. */
  secondWinds: number;

  // ---------- where the player is ----------
  /** The number of the act, counting from 1. */
  act: number;
  /** See data/acts.ts for how stages are numbered. On the train, this counts the waves from 0. */
  stage: number;
  stageStartedAt: number;
  stageStartLevel: number;
  route: Route;
  visitedTiles: TileId[];
  /** From 0 at the start of the map to 1 at its exit, now and at the farthest. */
  progress: number;
  bestProgress: number;
  /** The stretch between two gates that the player is in. */
  zone: number;

  // ---------- the camp store ----------
  shopOffers: PowerOffer[] | null;
  hasBoughtPower: boolean;
  gambleCount: number;

  // ---------- on the map ----------
  enemies: Enemy[];
  shots: Shot[];
  orbs: Orb[];
  firePatches: FirePatch[];
  telegraphs: Telegraph[];
  delayedActions: DelayedAction[];
  drops: Drop[];
  effects: Effect[];
  floatingTexts: FloatingText[];
  bossFight: BossFight | null;
  bossCrashes: number;
  /** Whether this run was the first to beat its act. */
  isFirstActWin: boolean;

  // ---------- where monsters come from ----------
  /** Monsters of this zone that have not appeared yet. */
  reserves: number;
  roamingPacksLeft: number;
  spawnCooldown: number;
  /** Seconds without progress, and the progress at which that was last reset. */
  lingerSeconds: number;
  lingerMark: number;
  lingerWarnedAt: number;
  directorCredits: number;
  directorCooldown: number;
  nextPackKind: EliteKind;
  secondsSincePack: number;
  /** Until another ordinary monster may start a leap. */
  leapCooldown: number;
  pathfindingCooldown: number;

  // ---------- the player's powers ----------
  /** Seconds until each power fires. */
  powerCooldowns: Powers;
  scytheAngle: number;
  scythes: [x: number, y: number, angle: number][];
  orbsCut: number;
  smokeCooldown: number;
  enemiesInSmoke: number;
  /** Distance walked since Burning wake last left fire. */
  distanceSinceFire: number;
  /** Distance walked since the last Thundering shockwave. */
  distanceSinceStride: number;
  kegs: Keg[];
  pickaxes: Pickaxe[];
  /** Until lightning jumps between stuck pickaxes again. */
  rodCooldown: number;
  lanternCooldown: number;
  wisps: Wisp[];
  /** When the iron plate of a Plated item is back. */
  plateReadyAt: number;
  /** When Spiteful items may strike back again. */
  nextSpiteAt: number;

  // ---------- on screen ----------
  screenShake: number;
  /** Seconds, as the player sees them, that the game still runs slower. */
  slowMotionSeconds: number;
  messageSeconds: number;

  // ---------- for the run log, on this map ----------
  record: RunRecord;
  mapSummaries: MapSummary[];
  gateFightSeconds: number[];
  damageDealt: Tally;
  damageTaken: Tally;
  hitsTaken: Tally;
  healingDone: Tally;
  attacksDodged: Tally;
  enemyAttacks: Tally;
  dodgeCount: number;
  kills: number;
  eliteKills: number;
  lastHitBy?: string;
  damageSinceSample: number;
  sampleCooldown: number;
  killsAtLastSample: number;
  paceCounters: PaceCounters;
}
