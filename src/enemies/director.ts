/**
 * The spawn director sends roaming elite packs after the player. It earns credits over time and
 * spends them on packs, so the fights are spaced out but never predictable.
 */
import type { EliteKind, Pack } from '../types/index.ts';
import { sounds } from '../core/sound.ts';
import { random } from '../core/utils.ts';
import { runProgress, state } from '../game/state.ts';
import { TUNING } from '../tuning.ts';
import { showMessage } from '../ui/hud.ts';
import { findSpawnPoint, spawnPack } from './spawn.ts';

const SECONDS_BETWEEN_DECISIONS = 1;
const MAX_ACTIVE_PACKS = 2;
/** Chance per decision to buy a pack that can be afforded. */
const BUY_CHANCE = 0.35;
const BLUE_CHANCE = 0.62;

/** Whether the player already has enough to deal with. */
function isPlayerBusy() {
  const activePacks = new Set<Pack>();
  for (const enemy of state.enemies) {
    if (enemy.elite && !enemy.isAsleep) {
      activePacks.add(enemy.pack);
    }
  }
  const isFightingGuards = [...activePacks].some((pack) => pack.gate);
  return isFightingGuards || activePacks.size >= MAX_ACTIVE_PACKS;
}

function modifierCountFor(kind: EliteKind) {
  if (kind === 'blue') {
    return runProgress() > 0.5 ? 2 : 1;
  }
  return runProgress() > 0.4 ? 3 : 2;
}

/** Saves up credits, and sends a roaming pack when there are enough for one. */
export function updateDirector(deltaSeconds: number) {
  if (state.bossFight) {
    return;
  }
  state.directorCredits += deltaSeconds * TUNING.directorCreditRate(state.bestProgress);
  state.secondsSincePack += deltaSeconds;
  state.directorCooldown -= deltaSeconds;
  if (state.directorCooldown > 0) {
    return;
  }
  state.directorCooldown = SECONDS_BETWEEN_DECISIONS;
  if (state.roamingPacksLeft <= 0 || isPlayerBusy()) {
    return;
  }

  const kind = state.nextPackKind;
  const price = kind === 'blue' ? TUNING.bluePackPrice : TUNING.yellowPackPrice;
  const isOverdue = state.secondsSincePack > TUNING.maxSecondsWithoutPack;
  if (isOverdue || (state.directorCredits >= price && random() < BUY_CHANCE)) {
    sendPack(kind, price);
  }
}

function sendPack(kind: EliteKind, price: number) {
  const spawnPoint = findSpawnPoint(26);
  if (!spawnPoint) {
    return;
  }
  state.roamingPacksLeft--;
  state.directorCredits = Math.max(0, state.directorCredits - price);
  state.secondsSincePack = 0;
  spawnPack(kind, ...spawnPoint, { modifierCount: modifierCountFor(kind) });
  sounds[kind]();
  showMessage(kind === 'blue' ? 'A blue pack hunts you' : 'A yellow elite hunts you');
  state.nextPackKind = random() < BLUE_CHANCE ? 'blue' : 'yellow';
}
