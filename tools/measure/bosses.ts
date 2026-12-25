import type { BotRun } from '../bot/index.ts';
import type { BotOptions } from '../bot/options.ts';
import type { Measurement } from './measurement.ts';
import { ACTS } from '../../src/data/acts.ts';
import { UPGRADE_LEVELS } from '../bot/players.ts';
import { playSetups } from '../bot/pool.ts';
import { addTallies, average, describeTally, formatTable, percent, shareOf } from '../report.ts';

function setupsFor(act: number): Record<string, BotOptions> {
  const levels = Object.entries(UPGRADE_LEVELS).map(([name, upgrades]) => [
    name,
    { act, upgrades, startsAtBoss: true, avoidsOrbs: true },
  ]);
  return Object.fromEntries([
    ...levels,
    ['busted build', { act, isBusted: true, avoidsOrbs: true }],
  ]);
}

function describeLamp(runs: BotRun[]) {
  const fights = runs.flatMap(({ bossFight }) => bossFight ?? []);
  const seconds = average(fights.map((fight) => fight.seconds));
  const firstTimes = fights.flatMap(({ lamp }) => lamp.firstOutAt ?? []);
  return {
    'lamp out': percent(average(fights.map(({ lamp }) => lamp.secondsOut)) / (seconds || 1)),
    'first after': firstTimes.length > 0 ? `${Math.round(average(firstTimes))} s` : 'never',
    'by blasts': average(fights.map(({ lamp }) => lamp.blastCount)).toFixed(1),
    'by falls': average(fights.map(({ lamp }) => lamp.fallCount)).toFixed(1),
  };
}

function describeFights(name: string, runs: BotRun[], hasLamp: boolean) {
  const wonFights = runs.flatMap(({ bossFight }) => (bossFight?.isWon ? bossFight : []));
  const lostFights = runs.flatMap(({ bossFight }) => (bossFight?.isWon === false ? bossFight : []));
  const inPhase = (phase: number) => lostFights.filter((fight) => fight.phase === phase).length;
  return {
    player: name,
    fights: runs.length,
    won: shareOf(runs, ({ bossFight }) => Boolean(bossFight?.isWon)),
    'in seconds': Math.round(average(wonFights.map(({ seconds }) => seconds))) || 'never',
    'lost in phase 1/2/3': [0, 1, 2].map(inPhase).join('/'),
    ...(hasLamp ? describeLamp(runs) : {}),
    'hurt by': describeTally(
      addTallies(runs.flatMap((run) => run.maps.map((map) => map.damageTaken))),
      4,
    ),
  };
}

export const bosses: Measurement = {
  description: 'How often bots beat each boss with an ordinary build, by their upgrades',
  async measure(seconds) {
    const reports: string[] = [];
    for (const [index, { boss }] of ACTS.entries()) {
      const setups = setupsFor(index + 1);
      const results = await playSetups('playRun', setups, seconds / ACTS.length);
      const rows = Object.entries(results).map(([name, runs]) =>
        describeFights(name, runs, boss === 'foreman'),
      );
      reports.push(`the ${boss}\n${formatTable(rows)}`);
    }
    return reports.join('\n\n');
  },
};
