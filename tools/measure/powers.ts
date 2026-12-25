import type { EvolutionId } from '../../src/types/index.ts';
import type { PowerTest, PowerTestOptions } from '../bot/power-test.ts';
import type { Measurement } from './measurement.ts';
import { keysOf } from '../../src/core/utils.ts';
import { EVOLUTIONS } from '../../src/data/evolutions.ts';
import { SPECIAL_EFFECTS } from '../../src/data/items.ts';
import { POWERS } from '../../src/data/powers.ts';
import { playSetups } from '../bot/pool.ts';
import { addTallies, average, describeTally, formatTable, sum } from '../report.ts';

/** The rank at which a power evolves, so evolutions and their powers can be compared. */
const RANK = 5;
/** What the item effects are added to. */
const COMMON_BUILD: PowerTestOptions = { powers: { bells: 5, bolt: 4 } };

function describeTests(name: string, tests: PowerTest[]) {
  const damageDealt = addTallies(tests.map((test) => test.damageDealt));
  const seconds = sum(tests.map((test) => test.seconds));
  return {
    build: name,
    tests: tests.length,
    'damage/s': Math.round(sum(Object.values(damageDealt)) / seconds),
    kills: Math.round(average(tests.map(({ kills }) => kills))),
    gold: Math.round(average(tests.map(({ gold }) => gold))),
    'health lost': Math.round(average(tests.map(({ healthLost }) => healthLost))),
    from: describeTally(damageDealt, 3),
  };
}

async function compare(setups: Record<string, PowerTestOptions>, seconds: number) {
  const results = await playSetups('testPowers', setups, seconds);
  return formatTable(Object.entries(results).map(([name, tests]) => describeTests(name, tests)));
}

function evolutionSetups(id: EvolutionId): [string, PowerTestOptions][] {
  const { partner, name } = EVOLUTIONS[id];
  const powers = { [id]: RANK, [partner]: 1 };
  return [
    [`${id} + ${partner}`, { powers }],
    [`  as ${name}`, { powers, evolution: id }],
  ];
}

export const powers: Measurement = {
  description: 'What every power does on its own at rank 5, and what its evolution adds',
  measure(seconds) {
    const singles = keysOf(POWERS).map((id) => [id, { powers: { [id]: RANK } }]);
    const pairs = keysOf(EVOLUTIONS).flatMap(evolutionSetups);
    return compare(Object.fromEntries([...singles, ...pairs]), seconds);
  },
};

export const effects: Measurement = {
  description: 'What every item effect adds to a common build',
  measure(seconds) {
    const withEffects = keysOf(SPECIAL_EFFECTS).map((effect) => [
      effect,
      { ...COMMON_BUILD, effect },
    ]);
    return compare(Object.fromEntries([['none', COMMON_BUILD], ...withEffects]), seconds);
  },
};
