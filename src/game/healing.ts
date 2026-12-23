/** Recovering health. */
import { hasRouteEffect, state, addToTally } from './state.ts';

/** The Withering curse halves all healing, except the camp's pool. */
export function healingMultiplier() {
  return hasRouteEffect('wither') ? 0.5 : 1;
}

/** Recovers health up to the player's maximum. `source` names it in the run log. */
export function restoreHealth(amount: number, source: string) {
  const healing = source === 'pool' ? amount : amount * healingMultiplier();
  const restored = Math.min(healing, state.totals.maxHealth - state.hero.health);
  if (restored > 0) {
    state.hero.health += restored;
    addToTally(state.healingDone, source, restored);
  }
}

/** Shows a number floating up from the player. */
export function showHealingText(amount: number, seconds: number) {
  const { x, y } = state.hero;
  state.floatingTexts.push({
    x,
    y,
    height: 60,
    text: `+${Math.round(amount)}`,
    secondsLeft: seconds,
    isHealing: true,
  });
}

/** Heals the player and shows by how much. `source` is its name in the run log. */
export function healWithText(amount: number, source: string) {
  restoreHealth(amount, source);
  showHealingText(amount * healingMultiplier(), 0.8);
}
