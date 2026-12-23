/** What the player is offered: items, elites, routes, level-ups and evolutions. */
import { repeat, startTestRun, withFixedRandom } from './helpers.ts';
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { ACTS } from '../src/data/acts.ts';
import { SPECIAL_EFFECTS } from '../src/data/items.ts';
import { pickModifiers, pickYellowModifiers } from '../src/data/modifiers.ts';
import { GATE_GUARDS } from '../src/data/monsters.ts';
import { MAX_POWER_RANK } from '../src/data/powers.ts';
import { CONFLICTING_BOONS } from '../src/data/routes.ts';
import { STATS } from '../src/data/stats.ts';
import { evolutionHint, evolve, readyEvolutions } from '../src/game/evolutions.ts';
import { makeItem } from '../src/game/items.ts';
import { evolutionsOfAct, offerablePowers, pickPowersToOffer } from '../src/game/power-pool.ts';
import { createSampleBuild } from '../src/game/practice.ts';
import { startingPickCount } from '../src/game/run.ts';
import { recalculateTotals } from '../src/game/totals.ts';
import { TICK_SECONDS, updateGame } from '../src/game/update.ts';
import type { Item, Powers } from '../src/types/index.ts';
import { acceptInputAfter, chooseAction, dialogElement } from '../src/ui/dialog.ts';
import { openRouteChoice } from '../src/ui/routes.ts';

function createRing(details: Partial<Item>): Item {
  return {
    slot: 'ring',
    isRare: false,
    name: 'Test ring',
    bonuses: {},
    effect: 'spite',
    strength: 1,
    ...details,
  };
}

describe('items', () => {
  for (const { color, isRare, bonusCount, strengthIndex } of [
    { color: 'blue', isRare: false, bonusCount: 1, strengthIndex: 0 },
    { color: 'yellow', isRare: true, bonusCount: 2, strengthIndex: 1 },
  ]) {
    test(`${color} ones have ${bonusCount} bonuses and the right strength`, () => {
      startTestRun();
      for (const item of repeat(400, () => makeItem(isRare))) {
        assert.equal(Object.keys(item.bonuses).length, bonusCount);
        assert.equal(item.strength, SPECIAL_EFFECTS[item.effect].strengths[strengthIndex]);
      }
    });
  }

  test('never have an effect the player cannot use or already wears', () => {
    const run = startTestRun(); // owns only the ember bolt
    run.items.ring = createRing({ effect: 'echo' });
    run.stats.dodge = 1;
    const effects = new Set(repeat(400, () => makeItem(true, 'weapon').effect));
    for (const effect of effects) {
      const { requiredPower } = SPECIAL_EFFECTS[effect];
      assert.ok(!requiredPower || requiredPower === 'bolt', effect);
    }
    assert.ok(effects.has('fork'));
    assert.ok(!effects.has('echo'), 'already worn');
    assert.ok(!effects.has('fleet'), 'a second dodge is already owned');
  });
});

test('totals add up stats, items, boons and permanent upgrades', () => {
  const run = startTestRun({ upgrades: { damage: 2, secondWind: 1, headStart: 1 } });
  run.stats.damage = 1;
  run.items.ring = createRing({
    bonuses: { damage: 10, health: 20 },
    effect: 'spite',
    strength: 75,
  });
  run.route.boon = 'wrath';
  recalculateTotals();
  assert.equal(run.totals.damage, 1 + (15 * 2 + 6 + 10 + 30) / 100);
  assert.equal(run.totals.maxHealth, 120);
  assert.equal(run.totals.spite, 75);
});

describe('elites', () => {
  test('have the right number of different modifiers', () => {
    for (const count of [1, 2, 3, 4]) {
      const picks = [
        ...repeat(100, () => pickModifiers(count)),
        ...repeat(100, () => pickYellowModifiers(count)),
      ];
      for (const modifiers of picks) {
        // a yellow with all four that does not blink has only the other three to carry
        const expected = count === 4 && !modifiers.includes('blinking') ? 3 : count;
        assert.equal(modifiers.length, expected);
        assert.equal(new Set(modifiers).size, expected);
      }
    }
  });

  test('blink at most half of the time when yellow, so the rest leap', () => {
    for (const count of [2, 3, 4]) {
      const picks = repeat(4000, () => pickYellowModifiers(count));
      const blinking = picks.filter((modifiers) => modifiers.includes('blinking'));
      const share = blinking.length / picks.length;
      assert.ok(share > 0.45 && share < 0.55, `${count} modifiers: ${share}`);
    }
  });
});

test('routes lead to three different places, with curses that do not cancel their boon', () => {
  const run = startTestRun();
  repeat(400, () => {
    run.visitedTiles = ['church'];
    openRouteChoice(1);
    const routes = run.routeOffers!;
    assert.equal(new Set(routes.map(({ tile }) => tile)).size, 3);
    assert.equal(new Set(routes.map(({ curse }) => curse)).size, 3);
    for (const { tile, curse, boon } of routes) {
      assert.notEqual(tile, 'church', 'never the place just left');
      assert.ok(!CONFLICTING_BOONS[curse!]?.includes(boon!), `${curse} with ${boon}`);
    }
  });
});

describe('evolutions', () => {
  test('need rank 5 and the partner', () => {
    const run = startTestRun();
    run.powers = { bolt: 1, bells: 5 };
    assert.deepEqual(readyEvolutions(), []);
    assert.match(evolutionHint('bells'), /Rank 5 with Arc chain: Storm bells/);

    run.powers = { bolt: 1, bells: 4, chain: 8 };
    assert.deepEqual(readyEvolutions(), []);
    assert.match(evolutionHint('chain'), /Lets Falling bells evolve/);

    run.powers.bells = 5;
    assert.deepEqual(readyEvolutions(), ['bells']);
    evolve('bells');
    assert.deepEqual(readyEvolutions(), [], 'only once');
    assert.equal(evolutionHint('bells'), '');
  });

  test('of act 2 need a power that act 1 does not have', () => {
    startTestRun().powers = { smoke: 5 };
    assert.doesNotMatch(evolutionHint('smoke'), /Lantern/);
    assert.equal(evolutionsOfAct(1).length, 4);

    const run = startTestRun({ act: 2 });
    run.powers = { smoke: 5, scythes: 5 };
    assert.match(evolutionHint('smoke'), /Lets Circling scythes/);
    assert.match(evolutionHint('smoke'), /with Lantern: Will-o'-wisps/);
    assert.equal(evolutionsOfAct(2).length, 7);
    run.powers.lantern = 1;
    assert.deepEqual(readyEvolutions().toSorted(), ['scythes', 'smoke']);
  });

  test('are always offered when ready, and do not cost a rank', () => {
    const run = startTestRun();
    run.powers = { bolt: 1, bells: 5, chain: 1 };
    run.level = 20;
    run.pendingLevelUps = 1;
    updateGame(TICK_SECONDS);
    assert.equal(run.choices!.length, 3);
    assert.equal(run.choices![0], 'evolution:bells');

    acceptInputAfter(-1);
    chooseAction('1');
    assert.equal(run.evolutions.bells, true);
    assert.equal(run.powers.bells, 5);
    assert.equal(run.dialogActions, null);
  });
});

test('level-ups offer powers on even levels, stats on odd ones, and healing when hurt', () => {
  const run = startTestRun();
  const levelUp = (level: number, health: number) => {
    run.level = level;
    run.pendingLevelUps = 1;
    run.hero.health = health;
    withFixedRandom(0.5, () => updateGame(TICK_SECONDS));
    const offersStats = run.choices!.every((id) => id in STATS);
    const offersHealing = run.dialogActions![4] !== undefined;
    run.dialogActions = null;
    return { offersStats, offersHealing };
  };
  assert.deepEqual(levelUp(10, 100), { offersStats: false, offersHealing: false });
  assert.deepEqual(levelUp(11, 100), { offersStats: true, offersHealing: false });
  assert.deepEqual(levelUp(12, 40), { offersStats: false, offersHealing: true });
});

describe('the powers a player can find', () => {
  const NEW_POWERS = ['kegs', 'pickaxes', 'lantern'];
  const offeredIn = (act: number, powers: Powers) => {
    startTestRun({ act }).powers = powers;
    return offerablePowers();
  };

  test('are only the first seven in act 1, and all ten from act 2 on', () => {
    assert.equal(offeredIn(1, { bolt: 1 }).length, 7);
    assert.ok(!offeredIn(1, { bolt: 1 }).some((id) => NEW_POWERS.includes(id)));
    assert.equal(offeredIn(2, { bolt: 1 }).length, 10);
  });

  test('are only their own once they carry five in act 2', () => {
    const four: Powers = { bolt: 1, bells: 8, chain: 2, frost: 3 };
    assert.equal(offeredIn(2, four).length, 9, 'one is at its highest rank');
    assert.equal(offeredIn(1, { ...four, smoke: 1 }).length, 6, 'act 1 has no limit');
    assert.deepEqual(offeredIn(2, { ...four, lantern: 1 }).toSorted(), [
      'bolt',
      'chain',
      'frost',
      'lantern',
    ]);
  });

  test('always include one that makes a pair in act 2, until they have one', () => {
    const offersFor = (powers: Powers) => {
      startTestRun({ act: 2 }).powers = powers;
      return repeat(80, () => pickPowersToOffer(3));
    };
    // bells evolve with chain, and nothing else fits either of these two
    for (const offer of offersFor({ bells: 1 })) {
      assert.ok(offer.includes('chain'), offer.join(', '));
      assert.equal(new Set(offer).size, 3);
    }
    const withPair = offersFor({ bells: 1, chain: 1, frost: 1 });
    assert.ok(withPair.some((offer) => !offer.includes('bolt') && !offer.includes('pickaxes')));
  });

  test('come with a word about the limit where there is one', () => {
    const levelUpText = (act: number, powers: Powers) => {
      const run = startTestRun({ act });
      run.powers = powers;
      run.level = 10;
      run.pendingLevelUps = 1;
      updateGame(TICK_SECONDS);
      return dialogElement.innerHTML;
    };
    assert.doesNotMatch(levelUpText(1, { bolt: 1 }), /You carry/);
    assert.match(levelUpText(2, { bolt: 1 }), /You carry 1 of 5 powers/);
    const five: Powers = { bolt: 1, bells: 1, chain: 1, kegs: 1, lantern: 1 };
    assert.match(levelUpText(2, five), /only those are offered/);
  });
});

test('practice builds stay within the rules', () => {
  startTestRun();
  for (const build of repeat(50, () => createSampleBuild(true))) {
    const ranks = Object.values(build.powers);
    assert.ok(ranks.every((rank) => rank >= 1 && rank <= MAX_POWER_RANK));
    assert.equal(Object.keys(build.items).length, 4);
  }
});

test('every act has guards for all of its gates, and a camp before its last map', () => {
  for (const { mapCount, mapsBeforeCamp } of ACTS) {
    assert.ok(mapsBeforeCamp < mapCount);
    assert.ok(GATE_GUARDS.length >= mapCount);
    const ordinaryMaps = GATE_GUARDS.slice(0, mapCount - 1);
    assert.ok(ordinaryMaps.every((plan) => plan.length === 4));
  }
});

test('starting picks are numbered when Head start gives more than one', () => {
  const readTitles = (headStart: number) => {
    const run = startTestRun({ upgrades: { headStart } });
    run.startingPicks = startingPickCount();
    const titles: string[] = [];
    while (run.startingPicks > 0) {
      updateGame(TICK_SECONDS);
      titles.push(dialogElement.innerHTML.match(/<h2>(.*?)<\/h2>/)![1]);
      run.dialogActions = null;
    }
    return titles;
  };
  assert.deepEqual(readTitles(0), ['Choose a power to start with']);
  assert.deepEqual(readTitles(2), [
    'Choose a power to start with (1 of 3)',
    'Choose a power to start with (2 of 3)',
    'Choose a power to start with (3 of 3)',
  ]);
});
