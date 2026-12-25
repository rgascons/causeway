import type { BotRun } from '../bot/index.ts';
import type { Act } from '../../src/types/index.ts';
import type { Measurement } from './measurement.ts';
import { ACTS, mapIndexOf } from '../../src/data/acts.ts';
import { PLAYS_LIKE_A_PERSON, SOME_UPGRADES } from '../bot/players.ts';
import { playSetups } from '../bot/pool.ts';
import { addTallies, average, describeTally, formatTable, shareOf, sum } from '../report.ts';

/** Maps that ended sooner say little about their pace. */
const MIN_MAP_SECONDS = 20;

function listMaps(act: Act, runs: BotRun[]) {
  return runs.flatMap((run) =>
    run.maps
      .filter(({ seconds, tile }) => seconds > MIN_MAP_SECONDS && tile !== 'camp')
      .map((map) => ({
        ...map,
        number: mapIndexOf(act, map.stage) + 1,
        isLost: !run.isWon && run.stage === map.stage,
      })),
  );
}

type PlayedMap = ReturnType<typeof listMaps>[number];

function describeMaps(name: string, maps: PlayedMap[]) {
  const damageTaken = addTallies(maps.map((map) => map.damageTaken));
  return {
    where: name,
    maps: maps.length,
    'lost there': shareOf(maps, ({ isLost }) => isLost),
    seconds: Math.round(average(maps.map(({ seconds }) => seconds))),
    'kills/s': average(maps.map(({ pace }) => pace.killsPerSecond)).toFixed(1),
    'quiet %': Math.round(average(maps.map(({ pace }) => pace.quietPercent))),
    'yellow %': Math.round(average(maps.map(({ pace }) => pace.yellowPercent))),
    'longest gap': Math.round(average(maps.map(({ pace }) => pace.longestRewardGap))),
    'damage taken': Math.round(sum(Object.values(damageTaken)) / maps.length),
    'mostly from': describeTally(damageTaken, 4),
  };
}

function describeGroups(maps: PlayedMap[], nameOf: (map: PlayedMap) => string) {
  const groups = [...Map.groupBy(maps, nameOf)].sort(([first], [second]) =>
    first.localeCompare(second),
  );
  return formatTable(groups.map(([name, group]) => describeMaps(name, group)));
}

export const maps: Measurement = {
  description: 'Where bots lose in every act, and the pace of its maps and places',
  async measure(seconds) {
    const setups = Object.fromEntries(
      ACTS.map(({ name }, index) => [
        name,
        { ...PLAYS_LIKE_A_PERSON, act: index + 1, upgrades: SOME_UPGRADES },
      ]),
    );
    const results = await playSetups('playRun', setups, seconds);
    return Object.entries(results)
      .map(([name, runs], index) => {
        const played = listMaps(ACTS[index], runs);
        return [
          `${name}: ${runs.length} runs, ${shareOf(runs, ({ isWon }) => isWon)} won`,
          describeGroups(played, ({ number }) => `map ${number}`),
          describeGroups(played, ({ tile }) => tile),
        ].join('\n\n');
      })
      .join('\n\n\n');
  },
};
