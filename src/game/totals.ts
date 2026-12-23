/** The player's totals: everything they own, added up. */
import type { BonusId, RunState, SpecialId, Totals } from '../types/index.ts';
import { keysOf } from '../core/utils.ts';
import { BOONS } from '../data/routes.ts';
import { STATS } from '../data/stats.ts';
import { UPGRADES } from '../data/upgrades.ts';
import { TUNING } from '../tuning.ts';
import { state } from './state.ts';

/** Percent. */
export const BASE_CRITICAL_CHANCE = 4;

type BonusSums = Record<BonusId, number>;

/** Adds up every bonus from stats, permanent upgrades, items and the current boon. */
function sumBonuses(run: RunState): BonusSums {
  const sums: BonusSums = {
    damage: 0,
    cooldown: 0,
    area: 0,
    speed: 0,
    health: 0,
    critical: BASE_CRITICAL_CHANCE,
    armor: 0,
    gold: 0,
    regeneration: 0,
    xp: 0,
    dodge: 0,
  };
  for (const id of keysOf(run.stats)) {
    sums[id] += run.stats[id]! * STATS[id].amount;
  }
  for (const id of keysOf(run.upgrades)) {
    // these two are not bonuses: they are used once, when a run starts and when the player dies
    if (id !== 'headStart' && id !== 'secondWind') {
      sums[id] += run.upgrades[id]! * UPGRADES[id].amount;
    }
  }
  const boonBonuses = (run.route.boon && BOONS[run.route.boon].bonuses) || {};
  for (const id of keysOf(boonBonuses)) {
    sums[id] += boonBonuses[id]!;
  }
  for (const item of Object.values(run.items)) {
    for (const id of keysOf(item.bonuses)) {
      sums[id] += item.bonuses[id]!;
    }
  }
  return sums;
}

/** Works out the player's totals. Call this after anything they own changes. */
export function recalculateTotals() {
  const sums = sumBonuses(state);
  const effects: Partial<Record<SpecialId, number>> = {};
  for (const item of Object.values(state.items)) {
    effects[item.effect] = item.strength;
  }
  const totals: Totals = {
    damage: 1 + sums.damage / 100,
    cooldown: 1 / (1 + sums.cooldown / 100),
    area: 1 + sums.area / 100,
    speed: 1 + sums.speed / 100,
    gold: 1 + sums.gold / 100,
    xp: 1 + sums.xp / 100,
    maxHealth: TUNING.playerHealth + sums.health,
    criticalChance: sums.critical / 100,
    armor: sums.armor,
    regeneration: TUNING.playerRegeneration + sums.regeneration,
    maxDodges: Math.min(TUNING.maxDodges, 1 + sums.dodge + (effects.fleet ?? 0)),
    ...effects,
  };
  state.totals = totals;
  state.hero.health = Math.min(state.hero.health, totals.maxHealth);
}
