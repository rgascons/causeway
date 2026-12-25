/** Lets bots play in several processes at once, because a run takes a while. */
import { fork } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import type { BotRun } from './index.ts';
import type { BotOptions } from './options.ts';
import type { PowerTest, PowerTestOptions } from './power-test.ts';

/** What bots can do, with what each needs to know and what comes out. */
export interface Tasks {
  playRun: { options: BotOptions; result: BotRun };
  testPowers: { options: PowerTestOptions; result: PowerTest };
}

export type Setups<T extends keyof Tasks> = Record<string, Tasks[T]['options']>;
export type Results<T extends keyof Tasks> = Record<string, Tasks[T]['result'][]>;

export interface Job<T extends keyof Tasks = keyof Tasks> {
  task: T;
  setups: Setups<T>;
  /** The setup to begin with, so that every process begins with another one. */
  firstSetup: number;
  seconds: number;
}

const WORKER_FILE = path.join(import.meta.dirname, 'worker.ts');
/** Processor threads that stay free for everything else on this computer. */
const SPARE_THREADS = 2;

function runWorker<T extends keyof Tasks>(job: Job<T>): Promise<Results<T>> {
  return new Promise((resolve, reject) => {
    const worker = fork(WORKER_FILE);
    worker.on('message', (results) => resolve(results as Results<T>));
    worker.on('exit', (code) => {
      if (code) {
        reject(new Error(`A bot crashed in one of these: ${JSON.stringify(job.setups)}`));
      }
    });
    worker.send(job);
  });
}

/**
 * Plays all setups in turn until the time is up, and returns the results by setup. Whatever has
 * begun is finished, so it takes a little longer than asked for.
 */
export async function playSetups<T extends keyof Tasks>(
  task: T,
  setups: Setups<T>,
  seconds: number,
): Promise<Results<T>> {
  const names = Object.keys(setups);
  const workerCount = Math.max(1, os.availableParallelism() - SPARE_THREADS);
  const resultsByWorker = await Promise.all(
    Array.from({ length: workerCount }, (_, index) =>
      runWorker({ task, setups, seconds, firstSetup: index % names.length }),
    ),
  );
  return Object.fromEntries(
    names.map((name) => [name, resultsByWorker.flatMap((results) => results[name] ?? [])]),
  );
}
