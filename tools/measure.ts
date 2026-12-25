/**
 * Measures the balance of the game, mostly by letting bots play it. How to read the results, and
 * what to aim for, is in docs/balance.md.
 *
 *   npm run measure                 lists the measurements
 *   npm run measure -- classes      runs one of them
 *   npm run measure -- classes 120  the same for longer, which makes it more certain
 */
import type { Measurement } from './measure/measurement.ts';
import { bosses } from './measure/bosses.ts';
import { classes } from './measure/classes.ts';
import { evolutions } from './measure/evolutions.ts';
import { maps } from './measure/maps.ts';
import { played } from './measure/played.ts';
import { effects, powers } from './measure/powers.ts';

const DEFAULT_SECONDS = 50;

const MEASUREMENTS: Record<string, Measurement> = {
  maps,
  classes,
  bosses,
  powers,
  effects,
  evolutions,
  played,
};

function printHelp() {
  console.log('Usage: npm run measure -- <name> [seconds]\n');
  console.log(
    Object.entries(MEASUREMENTS)
      .map(([name, { description }]) => `  ${name.padEnd(12)}${description}`)
      .join('\n'),
  );
}

const [name = '', seconds] = process.argv.slice(2);
if (Object.hasOwn(MEASUREMENTS, name)) {
  console.log(await MEASUREMENTS[name].measure(Number(seconds) || DEFAULT_SECONDS));
} else {
  printHelp();
}
