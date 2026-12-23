/**
 * Balance check: bots play a few setups for a while, and this prints how they did.
 *
 *   npm run simulate                     the setups below, for 20 seconds each, side by side
 *   npm run simulate -- 40               the same for 40 seconds
 *   npm run simulate -- 40 '{"mine": {"startsAtBoss": true, "upgrades": {"damage": 3}}}'
 *
 * All options are listed in bot/options.ts.
 */
import { fork } from 'node:child_process';
import os from 'node:os';
import type { Tally } from '../src/types/index.ts';
import type { BotRun } from './bot/index.ts';
import type { BotOptions } from './bot/options.ts';

const DEFAULT_SECONDS = 20;

const FEW_UPGRADES = { damage: 3, health: 3, cooldown: 2, area: 1, regeneration: 1 };
const DEFAULT_SETUPS: Record<string, BotOptions> = {
  'full run, a few upgrades': { damageForgiven: 0.5, dodgeChance: 0.7, upgrades: FEW_UPGRADES },
  'boss, no upgrades': { startsAtBoss: true },
  'boss, a few upgrades': { startsAtBoss: true, upgrades: FEW_UPGRADES },
};

interface Job {
  seconds: number;
  options: BotOptions;
}

// ---------- worker: plays until its time is up ----------

async function runWorker() {
  const { playRun } = await import('./bot/index.ts');
  process.on('message', ({ seconds, options }: Job) => {
    const runs: BotRun[] = [];
    const endTime = Date.now() + seconds * 1000;
    while (Date.now() < endTime) {
      runs.push(playRun(options));
    }
    process.send!(runs, undefined, undefined, () => process.exit());
  });
}

function startWorker(job: Job): Promise<BotRun[]> {
  return new Promise((resolve, reject) => {
    const worker = fork(import.meta.filename);
    worker.on('message', (runs) => resolve(runs as BotRun[]));
    worker.on('exit', (code) => {
      if (code) {
        reject(new Error(`A bot crashed while playing ${JSON.stringify(job.options)}`));
      }
    });
    worker.send(job);
  });
}

// ---------- main process: starts workers and prints what they found ----------

function sum(values: number[]) {
  return values.reduce((total, value) => total + value, 0);
}

function average(values: number[]) {
  return values.length > 0 ? sum(values) / values.length : 0;
}

function percent(share: number) {
  return `${Math.round(share * 100)}%`;
}

/** The share of runs for which something holds. */
function shareOf(runs: BotRun[], condition: (run: BotRun) => boolean) {
  return percent(runs.filter(condition).length / runs.length);
}

function describeDamage(runs: BotRun[]) {
  const damage: Tally = {};
  for (const map of runs.flatMap(({ maps }) => maps)) {
    for (const [source, amount] of Object.entries(map.damageDealt)) {
      damage[source] = (damage[source] ?? 0) + amount;
    }
  }
  const total = sum(Object.values(damage));
  const seconds = sum(runs.flatMap(({ maps }) => maps.map((map) => map.seconds)));
  const topSources = Object.entries(damage)
    .sort(([, first], [, second]) => second - first)
    .slice(0, 9)
    .map(([source, amount]) => `${source} ${percent(amount / total)}`);
  return `${Math.round(total / seconds)} per second, from ${topSources.join(', ')}`;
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
  const survivors = [0, 1, 2, 4].map((stage) => shareOf(runs, (run) => run.stage > stage));
  const lines = [
    `${runs.length} runs of ${minutes.toFixed(1)} minutes, ${shareOf(runs, (run) => run.isWon)} won`,
    `level ${Math.round(average(runs.map(({ level }) => level)))} at the end`,
    `${Math.round(average(runs.map(({ goldKept }) => goldKept)))} gold kept`,
    `alive after maps 1 to 4: ${survivors.join(', ')}`,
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

async function main() {
  const seconds = Number(process.argv[2]) || DEFAULT_SECONDS;
  const setups = process.argv[3]
    ? (JSON.parse(process.argv[3]) as Record<string, BotOptions>)
    : DEFAULT_SETUPS;
  const names = Object.keys(setups);
  const workersEach = Math.max(1, Math.floor((os.availableParallelism() - 2) / names.length));

  await Promise.all(
    names.map(async (name) => {
      const job = { seconds, options: setups[name] };
      const workers = Array.from({ length: workersEach }, () => startWorker(job));
      printResults(name, (await Promise.all(workers)).flat());
    }),
  );
}

const isWorker = process.send !== undefined;
await (isWorker ? runWorker() : main());
