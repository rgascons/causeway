/** Drops: XP, gold, hearts and items. */
import type { Drop, DropContents, Item } from '../types/index.ts';
import { sounds } from '../core/sound.ts';
import { hypot, random, randomBetween, TAU } from '../core/utils.ts';
import { describeEffect } from '../data/items.ts';
import { logEvent, summarizeItem } from '../save/log.ts';
import { TUNING } from '../tuning.ts';
import { showMessage, updateLoadoutBar } from '../ui/hud.ts';
import { keepOnGround } from '../world/paths.ts';
import { healWithText } from './healing.ts';
import { gainXp } from './levels.ts';
import { state } from './state.ts';
import { recalculateTotals } from './totals.ts';

/** With more drops than this on the ground, new XP is added to a gem that is already there. */
const MAX_DROPS = 260;
/** Seconds before a drop can be picked up, so the player sees it. */
const PICKUP_DELAY = 0.35;

/** Throws something onto the ground at the given place. */
export function spawnDrop(contents: DropContents, x: number, y: number) {
  if (contents.kind === 'xp' && state.drops.length > MAX_DROPS) {
    for (const drop of state.drops) {
      if (drop.kind === 'xp') {
        drop.amount += contents.amount;
        return;
      }
    }
  }
  const angle = random() * TAU;
  const speed = contents.kind === 'xp' ? randomBetween(0, 40) : randomBetween(60, 150);
  state.drops.push({
    ...contents,
    x,
    y,
    velocityX: Math.cos(angle) * speed,
    velocityY: Math.sin(angle) * speed,
    age: 0,
  });
}

/** Gives the player what is in a drop. With a higher pitch, XP sounds higher. */
export function collectDrop(drop: DropContents, pitch = 1) {
  switch (drop.kind) {
    case 'xp':
      gainXp(drop.amount);
      sounds.gem(pitch);
      break;
    case 'gold':
      state.gold += drop.amount;
      sounds.gold();
      break;
    case 'heal':
      healWithText(drop.amount, 'elite drop');
      break;
    case 'item':
      sounds.item();
      collectItem(drop.item);
      break;
  }
}

/** Puts an item on if its slot is empty; otherwise the player is asked which one to keep. */
function collectItem(item: Item) {
  if (state.items[item.slot]) {
    state.pendingItems.push(item);
    return;
  }
  equipItem(item);
  logEvent('item', { ...summarizeItem(item), action: 'auto' });
  showMessage(item.name, describeEffect(item));
}

/** Wears an item. Extra maximum health also counts as health gained. */
export function equipItem(item: Item) {
  const { hero } = state;
  const previousMaxHealth = state.totals.maxHealth;
  state.items[item.slot] = item;
  recalculateTotals();
  const { maxHealth } = state.totals;
  hero.health = Math.min(maxHealth, hero.health + Math.max(0, maxHealth - previousMaxHealth));
  updateLoadoutBar();
}

/** Lets drops slide to a stop, and pulls in those near the player. */
export function updateDrops(deltaSeconds: number) {
  if (state.ride?.magnet) {
    return; // then they all fly at once, see magnet.ts
  }
  for (const drop of state.drops) {
    drop.age += deltaSeconds;
    const distance = hypot(state.hero.x - drop.x, state.hero.y - drop.y) || 1;
    const isNear = drop.isPulled || distance < TUNING.pickupRadius;
    if (drop.age > PICKUP_DELAY && isNear) {
      pullDrop(drop, distance, deltaSeconds);
    } else {
      slideDrop(drop, deltaSeconds);
    }
  }
  state.drops = state.drops.filter((drop) => !drop.isCollected);
}

function pullDrop(drop: Drop, distance: number, deltaSeconds: number) {
  const { hero } = state;
  drop.isPulled = true;
  const speed = 300 + drop.age * 160;
  drop.x += ((hero.x - drop.x) / distance) * speed * deltaSeconds;
  drop.y += ((hero.y - drop.y) / distance) * speed * deltaSeconds;
  if (distance < 20 + speed * deltaSeconds) {
    drop.isCollected = true;
    collectDrop(drop);
  }
}

function slideDrop(drop: Drop, deltaSeconds: number) {
  drop.x += drop.velocityX * deltaSeconds;
  drop.y += drop.velocityY * deltaSeconds;
  drop.velocityX *= 0.9;
  drop.velocityY *= 0.9;
  keepOnGround(drop, 8);
}
