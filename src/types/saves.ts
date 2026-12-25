/** What is saved, and where to. */
import type { Item, Pace, Powers, Route, Stats, Upgrades } from './run.ts';
import type { ClassId, Tally } from './ids.ts';

export type RunResult = 'won' | 'died' | 'quit';

/** Progress that lasts from one run to the next. */
export interface Bank {
  gold: number;
  upgrades: Upgrades;
  /** Classes that were bought. Free ones are not listed. */
  unlockedClasses: ClassId[];
  /** The highest act whose boss was defeated in a full run, or 0. Bosses unlock new things. */
  actsBeaten: number;
  /** What the next full run begins with. */
  keptItem?: Item;
  /** The last extra payment collected, so that none is collected twice. */
  lastPaymentId?: string;
}

export interface LogEvent {
  /** Seconds into the run. */
  time: number;
  stage: number;
  kind: string;
  [detail: string]: unknown;
}

export type SlimItem = Pick<Item, 'name' | 'slot' | 'isRare' | 'effect' | 'bonuses'>;

/** How one map went. */
export interface MapRecord extends Route {
  pace: Pace;
  stage: number;
  seconds: number;
  levelsGained: number;
  reachPercent: number;
  damageDealt: Tally;
  damageTaken: Tally;
  hitsTaken: Tally;
  healingDone: Tally;
  dodgeCount: number;
  attacksDodged: Tally;
  enemyAttacks: Tally;
  stats: Stats;
  powers: Powers;
  evolutions: string[];
  items: SlimItem[];
  gold: number;
}

/** The log of one run. */
export interface RunRecord {
  id: string;
  /** Version of the game. */
  version: string;
  /** Milliseconds. */
  startedAt: number;
  startedFrom: 'start' | 'practice' | 'boss' | 'busted' | 'train';
  act: number;
  classId: ClassId;
  events: LogEvent[];
  /**
   * One row every few seconds: time, stage, progress in percent, health, maximum health, level,
   * gold, kills, enemies awake, damage per second.
   */
  samples: number[][];
  maps: MapRecord[];
  upgrades?: Upgrades;
  result?: RunResult;
  goldKept?: number;
  killedBy?: string;
}

/** A place to keep documents. Paths look like `runs/abc`. */
export interface Store {
  /** Files on this computer, or the storage of the player's browser. */
  kind: 'files' | 'browser';
  doc: (path: string) => StoredDocument;
}

export interface StoredDocument {
  get: () => Promise<DocumentSnapshot>;
  set: (data: object) => Promise<unknown>;
}

export interface DocumentSnapshot {
  exists: boolean;
  data: () => unknown;
}
