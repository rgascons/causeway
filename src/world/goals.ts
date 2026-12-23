/** What the player walks towards: shrines, gates and the exit. */
import type { Shrine } from '../types/index.ts';
import { sounds } from '../core/sound.ts';
import { clamp, hypot, random, TAU } from '../core/utils.ts';
import { isExitOpen } from '../enemies/boss.ts';
import { spawnPack } from '../enemies/spawn.ts';
import { completeStage } from '../game/run.ts';
import { state } from '../game/state.ts';
import { showMessage } from '../ui/hud.ts';
import { isHeroAtExit } from './camp.ts';

/** The player has to stand within this distance to charge a shrine. */
export const SHRINE_RADIUS = 62;
/** Seconds the player has to stand on a shrine. */
export const SHRINE_CHARGE_SECONDS = 1.1;

/** Everything that moves the player on: gates, shrines, zones, and the exit. */
export function updateGoals(deltaSeconds: number) {
  for (const shrine of state.map.shrines) {
    if (!shrine.isUsed) {
      chargeShrine(shrine, deltaSeconds);
    }
  }
  for (const gate of state.map.gates) {
    const change = gate.isOpen ? -1.6 : 3;
    gate.raisedAmount = clamp(gate.raisedAmount + change * deltaSeconds, 0, 1);
  }
  if (isExitOpen() && isHeroAtExit()) {
    completeStage();
  }
}

/** Charges a shrine while the player stands on it, and slowly empties it when they step off. */
function chargeShrine(shrine: Shrine, deltaSeconds: number) {
  const { hero } = state;
  if (hypot(hero.x - shrine.x, hero.y - shrine.y) >= SHRINE_RADIUS) {
    shrine.chargeSeconds = Math.max(0, shrine.chargeSeconds - deltaSeconds);
    return;
  }
  shrine.chargeSeconds += deltaSeconds;
  if (shrine.chargeSeconds > SHRINE_CHARGE_SECONDS) {
    shrine.isUsed = true;
    answerShrine(shrine);
  }
}

function answerShrine(shrine: Shrine) {
  const kind = random() < 0.5 ? 'blue' : 'yellow';
  const angle = random() * TAU;
  spawnPack(kind, shrine.x + Math.cos(angle) * 110, shrine.y + Math.sin(angle) * 110, {
    modifierCount: 2,
    goldMultiplier: 2,
    dropsRareItems: true,
  });
  sounds[kind]();
  showMessage('The shrine answers');
}
