/** One of the processes that pool.ts starts. It plays until its time is up. */
import { playRun } from './index.ts';
import type { Job, Results, Tasks } from './pool.ts';
import { testPowers } from './power-test.ts';

const TASKS: { [T in keyof Tasks]: (options: Tasks[T]['options']) => Tasks[T]['result'] } = {
  playRun,
  testPowers,
};

function work<T extends keyof Tasks>({ task, setups, firstSetup, seconds }: Job<T>) {
  const names = Object.keys(setups);
  const results: Results<T> = {};
  const endTime = Date.now() + seconds * 1000;
  let turn = firstSetup;
  do {
    const name = names[turn % names.length];
    (results[name] ??= []).push(TASKS[task](setups[name]));
    turn++;
  } while (Date.now() < endTime);
  return results;
}

process.on('message', (job: Job) => {
  process.send!(work(job), undefined, undefined, () => process.exit());
});
