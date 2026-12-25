import type { BotRun } from '../bot/index.ts';
import type { BotOptions } from '../bot/options.ts';
import type { Measurement } from './measurement.ts';
import { ACTS } from '../../src/data/acts.ts';
import { MANY_UPGRADES } from '../bot/players.ts';
import { playSetups } from '../bot/pool.ts';
import { average, formatTable, shareOf } from '../report.ts';

/** A sturdy bot, so that most runs last long enough to evolve something. */
const STURDY: BotOptions = {
  classId: 'ringer',
  damageForgiven: 0.8,
  dodgeChance: 0.7,
  upgrades: MANY_UPGRADES,
};
/** What someone picks who wants the Ringer's evolution. */
const ON_PURPOSE = ['bells', 'chain'];

function describeRuns(name: string, runs: BotRun[]) {
  const evolvedRuns = runs.filter(({ evolutions }) => evolutions.length > 0);
  const firstLevels = evolvedRuns.map(({ evolutions }) => evolutions[0].level);
  return {
    picks: name,
    runs: runs.length,
    evolved: shareOf(runs, ({ evolutions }) => evolutions.length > 0),
    'first at level': Math.round(average(firstLevels)),
    'per run': average(runs.map(({ evolutions }) => evolutions.length)).toFixed(1),
    'end level': Math.round(average(runs.map(({ level }) => level))),
    won: shareOf(runs, ({ isWon }) => isWon),
  };
}

export const evolutions: Measurement = {
  description: 'How often powers evolve, by luck and on purpose',
  async measure(seconds) {
    const setups = Object.fromEntries(
      ACTS.flatMap((_, index) => [
        [`act ${index + 1}, by luck`, { ...STURDY, act: index + 1 }],
        [`act ${index + 1}, on purpose`, { ...STURDY, act: index + 1, favorites: ON_PURPOSE }],
      ]),
    ) as Record<string, BotOptions>;
    const results = await playSetups('playRun', setups, seconds);
    return formatTable(Object.entries(results).map(([name, runs]) => describeRuns(name, runs)));
  },
};
