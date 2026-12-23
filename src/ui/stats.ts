/** The stats section of the pause screen: what everything the player owns adds up to. */
import { STATS } from '../data/stats.ts';
import { UPGRADES } from '../data/upgrades.ts';
import { healingMultiplier } from '../game/healing.ts';
import { state } from '../game/state.ts';
import { BASE_CRITICAL_CHANCE } from '../game/totals.ts';
import { TUNING } from '../tuning.ts';
import { joinHtml } from './html.ts';

interface StatRow {
  /** What level-ups and permanent upgrades call it. */
  name: string;
  meaning: string;
  value: string;
  /** Whether anything the player owns has raised it. */
  isRaised: boolean;
}

/** Rounds away what floating point adds, so 0.35 + 0.4 does not become 0.7500000000000001. */
function tidyNumber(value: number) {
  return Number(value.toFixed(2));
}

/** Shows a multiplier as what it adds: 1.25 becomes "+25%". */
function percentRow(name: string, meaning: string, multiplier: number): StatRow {
  const percent = Math.round((multiplier - 1) * 100);
  return { name, meaning, value: `+${percent}%`, isRaised: percent > 0 };
}

function statRows(): StatRow[] {
  const { totals, hero, secondWinds, upgrades } = state;
  const criticalPercent = Math.round(totals.criticalChance * 100);
  const regeneration = tidyNumber(totals.regeneration * healingMultiplier());
  const rows: StatRow[] = [
    {
      name: STATS.health.name,
      meaning: 'Health',
      value: `${Math.ceil(hero.health)} / ${totals.maxHealth}`,
      isRaised: totals.maxHealth > TUNING.playerHealth,
    },
    percentRow(STATS.damage.name, 'Damage', totals.damage),
    // stored as the share of the usual waiting time, but shown as speed, like on its cards
    percentRow(STATS.cooldown.name, 'Recharge speed', 1 / totals.cooldown),
    percentRow(STATS.area.name, 'Power size', totals.area),
    percentRow(STATS.speed.name, 'Move speed', totals.speed),
    {
      name: STATS.critical.name,
      meaning: 'Double damage',
      value: `${criticalPercent}%`,
      isRaised: criticalPercent > BASE_CRITICAL_CHANCE,
    },
    {
      name: STATS.armor.name,
      meaning: 'Less damage per hit',
      value: String(totals.armor),
      isRaised: totals.armor > 0,
    },
    {
      name: UPGRADES.regeneration.name,
      meaning: 'Health per second',
      value: String(regeneration),
      isRaised: totals.regeneration > TUNING.playerRegeneration,
    },
    {
      name: STATS.dodge.name,
      meaning: 'Dodges',
      value: String(totals.maxDodges),
      isRaised: totals.maxDodges > 1,
    },
    percentRow(UPGRADES.gold.name, 'Gold', totals.gold),
    percentRow(UPGRADES.xp.name, 'XP', totals.xp),
    {
      name: UPGRADES.secondWind.name,
      meaning: 'Extra lives',
      // someone who has bought it and sees 0 would think that it does not work
      value: upgrades.secondWind && secondWinds === 0 ? 'Used' : String(secondWinds),
      isRaised: secondWinds > 0,
    },
  ];
  return rows;
}

/** Everything that makes the player stronger, added up. What nothing has raised yet is dimmed. */
export function statPanelHtml() {
  return `
    <h3>Stats</h3>
    <dl class="stat-totals">
      ${joinHtml(
        statRows(),
        ({ name, meaning, value, isRaised }) => `
          <div class="${isRaised ? 'is-raised' : ''}">
            <dt>${meaning}</dt>
            <dd>${value}</dd>
            <dd class="stat-name">${name}</dd>
          </div>`,
      )}
    </dl>
    <p>Level-ups, items, permanent upgrades and this map's boon, all added up.</p>`;
}
