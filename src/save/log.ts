/**
 * The run log: what happened in a run, saved so that balance can be judged from real play.
 * Only the local server keeps them. One document per run, `runs/<id>`, with the whole log as a string in its `log` field.
 */
import type { ClassId, Item, Pace, RunRecord, SlimItem, Tally } from '../types/index.ts';
import { keysOf, random } from '../core/utils.ts';
import { state } from '../game/state.ts';
import { keepsRunLogs, store } from './store.ts';

/** Raise this with every release, so logs from different versions can be told apart. */
export const GAME_VERSION = '19';

const SECONDS_PER_SAMPLE = 5;
const SAMPLES_PER_SAVE = 6;
const MAX_EVENTS = 900;
/** With this many kills or fewer in one sample, that moment counts as quiet. */
const QUIET_KILLS = 3;
/** Samples that count as the opening of a map: its first minute. */
const OPENING_SAMPLES = 12;
/** Shorter runs are not worth recording. */
const MIN_RUN_SECONDS = 3;

/** Events that feel like a reward. The time between them is part of a map's pace. */
const REWARD_EVENTS = new Set(['pick', 'stat', 'rest', 'item', 'pack', 'buy', 'gamble', 'evolve']);

let isSaving = false;
let shouldSaveAgain = false;

function roundTo(value: number, decimals: number) {
  return Number(value.toFixed(decimals));
}

/** An empty log for a new run. */
export function createRunRecord(classId: ClassId, act: number): RunRecord {
  const uniquePart = Math.floor(random() * 1e6).toString(36);
  return {
    id: Date.now().toString(36) + uniquePart,
    version: GAME_VERSION,
    startedAt: Date.now(),
    startedFrom: 'start',
    act,
    classId,
    events: [],
    samples: [],
    maps: [],
  };
}

/** The parts of an item worth keeping in the log. */
export function summarizeItem(item: Item): SlimItem {
  const { name, slot, isRare, effect, bonuses } = item;
  return { name, slot, isRare, effect, bonuses };
}

/** Adds an event to the log of the current run. */
export function logEvent(kind: string, details: object = {}) {
  if (REWARD_EVENTS.has(kind)) {
    noteReward();
  }
  const { events } = state.record;
  if (events.length < MAX_EVENTS) {
    events.push({ ...details, time: roundTo(state.time, 1), stage: state.stage, kind });
  }
}

/** Seconds since a moment given by performance.now(), for logging how long a choice took. */
export function secondsSince(moment: number) {
  return roundTo((performance.now() - moment) / 1000, 1);
}

function noteReward() {
  const counters = state.paceCounters;
  const gap = state.time - counters.lastRewardAt;
  counters.longestRewardGap = Math.max(counters.longestRewardGap, gap);
  counters.lastRewardAt = state.time;
}

/** How busy the current map has been so far. */
export function measurePace(): Pace {
  const counters = state.paceCounters;
  const seconds = state.time - state.stageStartedAt;
  const kills = state.kills - counters.startKills;
  const openingKills = counters.killHistory.slice(0, OPENING_SAMPLES).at(-1) ?? kills;
  const openingSeconds = Math.max(1, Math.min(OPENING_SAMPLES * SECONDS_PER_SAMPLE, seconds));
  const currentGap = state.time - counters.lastRewardAt;
  return {
    killsPerSecond: roundTo(kills / Math.max(1, seconds), 1),
    quietPercent: Math.round((counters.quietSamples / Math.max(1, counters.samples)) * 100),
    yellowPercent: Math.round((counters.yellowSeconds / Math.max(1, seconds)) * 100),
    longestRewardGap: Math.round(Math.max(counters.longestRewardGap, currentGap)),
    openingKillsPerSecond: roundTo(openingKills / openingSeconds, 1),
  };
}

/** Runs every tick, and takes a sample of the run every few seconds. */
export function recordSample(deltaSeconds: number) {
  const counters = state.paceCounters;
  if (state.enemies.some((enemy) => enemy.elite === 'yellow' && !enemy.isAsleep)) {
    counters.yellowSeconds += deltaSeconds;
  }
  state.sampleCooldown -= deltaSeconds;
  if (state.sampleCooldown > 0) {
    return;
  }
  state.sampleCooldown = SECONDS_PER_SAMPLE;

  counters.samples++;
  if (state.kills - state.killsAtLastSample <= QUIET_KILLS) {
    counters.quietSamples++;
  }
  counters.killHistory.push(state.kills - counters.startKills);
  state.killsAtLastSample = state.kills;

  const { samples } = state.record;
  samples.push([
    Math.round(state.time),
    state.stage,
    Math.round(state.progress * 100),
    Math.round(state.hero.health),
    state.totals.maxHealth,
    state.level,
    state.gold,
    state.kills,
    state.enemies.filter((enemy) => !enemy.isAsleep).length,
    Math.round(state.damageSinceSample / SECONDS_PER_SAMPLE),
  ]);
  state.damageSinceSample = 0;
  if (samples.length % SAMPLES_PER_SAVE === 0) {
    void saveRun();
  }
}

function roundTally(tally: Tally): Tally {
  return Object.fromEntries(
    Object.entries(tally).map(([name, amount]) => [name, Math.round(amount)]),
  );
}

/** Adds the map being left to the log. */
export function recordMap() {
  state.record.maps.push({
    pace: measurePace(),
    ...state.route,
    stage: state.stage,
    seconds: Math.round(state.time - state.stageStartedAt),
    levelsGained: state.level - state.stageStartLevel,
    reachPercent: Math.round(state.bestProgress * 100),
    damageDealt: roundTally(state.damageDealt),
    damageTaken: roundTally(state.damageTaken),
    hitsTaken: { ...state.hitsTaken },
    healingDone: roundTally(state.healingDone),
    dodgeCount: state.dodgeCount,
    attacksDodged: { ...state.attacksDodged },
    enemyAttacks: { ...state.enemyAttacks },
    stats: { ...state.stats },
    powers: { ...state.powers },
    evolutions: keysOf(state.evolutions),
    items: Object.values(state.items).map(summarizeItem),
    gold: state.gold,
  });
}

/** The document a run is stored as. The first fields are a summary that can be searched. */
function toStoredRun(record: RunRecord) {
  return {
    at: record.startedAt,
    v: record.version,
    from: record.startedFrom,
    act: record.act,
    class: record.classId,
    result: record.result ?? 'playing',
    lvl: state.level,
    secs: Math.round(state.time),
    gold: state.gold,
    stage: state.stage,
    reach: Math.round(state.bestProgress * 100),
    log: JSON.stringify(record),
  };
}

/**
 * Saves the run so far. Returns whether that worked. A save asked for while another is running
 * happens right after it.
 */
export async function saveRun(): Promise<boolean> {
  if (!store || !keepsRunLogs() || state.time < MIN_RUN_SECONDS) {
    return false;
  }
  if (isSaving) {
    shouldSaveAgain = true;
    return true;
  }
  isSaving = true;
  let hasSaved = false;
  try {
    await store.doc(`runs/${state.record.id}`).set(toStoredRun(state.record));
    hasSaved = true;
  } catch {
    // the next save tries again with everything so far
  }
  isSaving = false;
  if (shouldSaveAgain) {
    shouldSaveAgain = false;
    return saveRun();
  }
  return hasSaved;
}
