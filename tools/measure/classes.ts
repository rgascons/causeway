import type { BotRun } from '../bot/index.ts';
import type { BotOptions } from '../bot/options.ts';
import type { Measurement } from './measurement.ts';
import { CLASSES } from '../../src/data/classes.ts';
import { MANY_UPGRADES, PLAYS_LIKE_A_PERSON } from '../bot/players.ts';
import { playSetups } from '../bot/pool.ts';
import { average, formatTable, shareOf } from '../report.ts';

/** The classes from the mines cannot play act 1, so act 2 compares them all. */
const ACT = 2;

function setupFor(classId: string) {
  return { ...PLAYS_LIKE_A_PERSON, act: ACT, upgrades: MANY_UPGRADES, classId } as BotOptions;
}

function describeClass(name: string, runs: BotRun[]) {
  return {
    class: name,
    runs: runs.length,
    won: shareOf(runs, ({ isWon }) => isWon),
    'lost on map 1': shareOf(runs, ({ isWon, stage }) => !isWon && stage === 0),
    'reached the boss': shareOf(runs, ({ bossFight }) => Boolean(bossFight)),
    level: Math.round(average(runs.map(({ level }) => level))),
    evolved: shareOf(runs, ({ evolutions }) => evolutions.length > 0),
  };
}

export const classes: Measurement = {
  description: 'How far every class gets in act 2, with many upgrades',
  async measure(seconds) {
    const setups = Object.fromEntries(Object.keys(CLASSES).map((id) => [id, setupFor(id)]));
    const results = await playSetups('playRun', setups, seconds);
    return formatTable(Object.entries(results).map(([id, runs]) => describeClass(id, runs)));
  },
};
