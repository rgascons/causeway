/**
 * Balance check: bots play a few setups for a while, and this prints how they did.
 *
 *   npm run simulate                     the setups below, in turn, for 20 seconds
 *   npm run simulate -- 40               the same for 40 seconds
 *   npm run simulate -- 40 '{"mine": {"startsAtBoss": true, "upgrades": {"damage": 3}}}'
 *
 * All options are listed in bot/options.ts. For questions that come up often, such as how the
 * classes compare, there is `npm run measure`.
 */
import type { BotRun } from './bot/index.ts';
import type { BotOptions } from './bot/options.ts';
import { PLAYS_LIKE_A_PERSON, SOME_UPGRADES } from './bot/players.ts';
import { playSetups } from './bot/pool.ts';
import { addTallies, average, describeTally, shareOf, sum } from './report.ts';

const DEFAULT_SECONDS = 20;

const DEFAULT_SETUPS: Record<string, BotOptions> = {
  'full run, some upgrades': { ...PLAYS_LIKE_A_PERSON, upgrades: SOME_UPGRADES },
  'boss, no upgrades': { startsAtBoss: true },
  'boss, some upgrades': { startsAtBoss: true, upgrades: SOME_UPGRADES },
};

function describeDamage(runs: BotRun[]) {
  const maps = runs.flatMap((run) => run.maps);
  const damage = addTallies(maps.map(({ damageDealt }) => damageDealt));
  const perSecond = sum(Object.values(damage)) / sum(maps.map(({ seconds }) => seconds));
  return `${Math.round(perSecond)} per second, from ${describeTally(damage, 9)}`;
}

function describeEvolutions(runs: BotRun[]) {
  const levelsById = Map.groupBy(
    runs.flatMap(({ evolutions }) => evolutions),
    ({ id }) => id,
  );
  return [...levelsById].map(([id, evolutions]) => {
    const level = Math.round(average(evolutions.map((evolution) => evolution.level)));
    return `${id} ${evolutions.length} times, around level ${level}`;
  });
}

function printResults(name: string, runs: BotRun[]) {
  const minutes = average(runs.map(({ seconds }) => seconds)) / 60;
  const fights = runs.flatMap(({ bossFight }) => bossFight ?? []);
  const wonFights = fights.filter(({ isWon }) => isWon);
  const survivors = [0, 1, 2].map((stage) => shareOf(runs, (run) => run.stage > stage));
  const lines = [
    `${runs.length} runs of ${minutes.toFixed(1)} minutes, ${shareOf(runs, (run) => run.isWon)} won`,
    `level ${Math.round(average(runs.map(({ level }) => level)))} at the end`,
    `${Math.round(average(runs.map(({ goldKept }) => goldKept)))} gold kept`,
    `alive after maps 1 to 3: ${survivors.join(', ')}`,
    `damage: ${describeDamage(runs)}`,
  ];
  if (fights.length > 0) {
    const seconds = Math.round(average(wonFights.map((fight) => fight.seconds)));
    lines.push(`boss: beaten ${wonFights.length} of ${fights.length} times, in ${seconds} seconds`);
  }
  for (const evolution of describeEvolutions(runs)) {
    lines.push(`evolved: ${evolution}`);
  }
  const stuckCount = runs.filter(({ isFinished }) => !isFinished).length;
  if (stuckCount > 0) {
    lines.push(`WARNING: ${stuckCount} runs got stuck`);
  }
  console.log(`\n${name}\n  ${lines.join('\n  ')}`);
}

const [seconds, setupsJson] = process.argv.slice(2);
const setups = setupsJson ? (JSON.parse(setupsJson) as Record<string, BotOptions>) : DEFAULT_SETUPS;
const results = await playSetups('playRun', setups, Number(seconds) || DEFAULT_SECONDS);
for (const [name, runs] of Object.entries(results)) {
  printResults(name, runs);
}
