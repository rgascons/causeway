/**
 * Powder carriers leap at the player and blow up where they land, which hurts everyone nearby. One
 * that is killed before it lands only goes off with a small pop.
 */
import type { EliteEnemy, Enemy, HordeEnemy, Telegraph } from '../types/index.ts';
import { sounds } from '../core/sound.ts';
import { hypot } from '../core/utils.ts';
import { damageHero, explode, killEnemy } from '../game/combat.ts';
import { emitParticles, shakeScreen } from '../game/effects.ts';
import { enemyHealthScale, state } from '../game/state.ts';
import { shakeLamp } from './foreman.ts';

export const POWDER_COLOR = '#ff8a2e';

interface Blast {
  radius: number;
  fuseSeconds: number;
  /** What it does to monsters, before the health scale. */
  damage: number;
  /** What it does to the player, compared to touching a powder carrier. */
  heroDamageMultiplier: number;
  shake: number;
}

/** Enough to kill most ordinary monsters, but not shieldbearers and brutes. */
const FULL_BLAST: Blast = {
  radius: 115,
  fuseSeconds: 0.4,
  damage: 26,
  heroDamageMultiplier: 2.2,
  shake: 8,
};
/** Hurts, but does not even kill a healthy grunt. */
const SMALL_BLAST: Blast = {
  radius: 70,
  fuseSeconds: 0.6,
  damage: 8,
  heroDamageMultiplier: 1,
  shake: 2,
};

function blastOf(carrier: Enemy) {
  return carrier.hasLandedLeap ? FULL_BLAST : SMALL_BLAST;
}

/** Ends a powder carrier's leap: it gives its life for the full blast. */
export function landWithPowder(carrier: HordeEnemy | EliteEnemy) {
  carrier.leap = null;
  carrier.hasLandedLeap = true;
  killEnemy(carrier, { source: 'powder' });
}

/** Marks where a powder carrier that just died is about to blow up. */
export function lightFuse(carrier: Enemy) {
  const { radius, fuseSeconds } = blastOf(carrier);
  state.telegraphs.push({
    kind: 'powder',
    enemy: carrier,
    x: carrier.x,
    y: carrier.y,
    radius,
    secondsLeft: fuseSeconds,
    totalSeconds: fuseSeconds,
  });
  sounds.fuse();
}

/** Blows up. */
export function explodePowder({ enemy: carrier, x, y, radius }: Telegraph) {
  const { damage, heroDamageMultiplier, shake } = blastOf(carrier);
  sounds.blast();
  shakeScreen(shake);
  emitParticles(x, y, POWDER_COLOR, carrier.hasLandedLeap ? 20 : 6);
  const { blastproof = 0 } = state.totals;
  const monsterDamage = damage * enemyHealthScale() * (1 + blastproof);
  explode(x, y, radius, monsterDamage, POWDER_COLOR, {
    isRaw: true,
    ignoresBonuses: true,
    source: 'powder',
    pushForce: 320,
  });
  shakeLamp(x, y);
  if (blastproof < 1 && hypot(state.hero.x - x, state.hero.y - y) < radius) {
    damageHero(carrier.damage * heroDamageMultiplier * (1 - blastproof), 'powder blast');
  }
}
