/** The camp between maps 3 and 4: a healing pool that works once, and the store. */
import type { Station } from '../types/index.ts';
import { sounds } from '../core/sound.ts';
import { hypot } from '../core/utils.ts';
import { emitParticles } from '../game/effects.ts';
import { restoreHealth, showHealingText } from '../game/healing.ts';
import { completeStage } from '../game/run.ts';
import { state } from '../game/state.ts';
import { showMessage } from '../ui/hud.ts';
import { openShop } from '../ui/shop.ts';

/** How far the player has to step away before a station reacts to them again. */
const LEAVING_DISTANCE = 25;

/** Lets the pool, the store and the exit do their work when the player steps onto them. */
export function updateCamp() {
  const { hero, map } = state;
  for (const station of map.stations ?? []) {
    const distance = hypot(hero.x - station.x, hero.y - station.y);
    if (distance > station.radius + LEAVING_DISTANCE) {
      station.isHeroInside = false;
    }
    if (distance < station.radius && !station.isHeroInside) {
      station.isHeroInside = true;
      if (station.kind === 'shop') {
        openShop();
        return;
      }
      drinkFromPool(station);
    }
  }
  if (isHeroAtExit()) {
    completeStage();
  }
}

/** Whether the player stands on the way out of the current map. */
export function isHeroAtExit() {
  const { hero, map } = state;
  const [exitX, exitY] = map.exit;
  return hypot(hero.x - exitX, hero.y - exitY) < 60;
}

function drinkFromPool(pool: Station) {
  const { hero, totals } = state;
  if (pool.isUsed) {
    return;
  }
  if (hero.health >= totals.maxHealth - 0.5) {
    showMessage('You are already at full health');
    return;
  }
  pool.isUsed = true;
  showHealingText(totals.maxHealth - hero.health, 1);
  restoreHealth(Infinity, 'pool');
  emitParticles(hero.x, hero.y, '#9be8ff', 18);
  sounds.item();
  showMessage('The pool runs dry');
}
