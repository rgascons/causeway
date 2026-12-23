/**
 * Powder kegs: the player leaves them behind, and they blow up when a monster touches them. With
 * Chain blast, fire sets them off as well, and every blast leaves more of it.
 */
import type { Keg } from '../types/index.ts';
import { sounds } from '../core/sound.ts';
import { hypot, randomBetween, TAU } from '../core/utils.ts';
import { canBeHit, explode } from './combat.ts';
import { emitParticles } from './effects.ts';
import { state } from './state.ts';

export const KEG_COLOR = '#ffb04a';
/** Seconds before a keg can go off, so that it is not wasted on whoever is right there. */
const ARMING_SECONDS = 0.3;
const KEG_SECONDS = 15;
const TOUCH_DISTANCE = 20;
/** No kegs are left while there is nothing to use them on within this distance. */
const MONSTER_DISTANCE = 620;
/** How much larger and stronger blasts are with Chain blast. */
const CHAIN_BLAST_GROWTH = 1.25;
const FLAMES_PER_BLAST = 5;
/** No blast leaves more fire while this many patches are burning. */
const MAX_FIRE_PATCHES = 130;

function blastRadius(rank: number) {
  const growth = state.evolutions.burningWake ? CHAIN_BLAST_GROWTH : 1;
  return (80 + 5 * rank) * state.totals.area * growth;
}

function blastDamage(rank: number) {
  const growth = state.evolutions.burningWake ? CHAIN_BLAST_GROWTH : 1;
  return (30 + 9 * rank) * growth;
}

function maxKegs(rank: number) {
  return 4 + rank;
}

/** Leaves kegs behind the player. Returns false if there is no monster anywhere near. */
export function dropKegs(rank: number) {
  const { hero } = state;
  const isNeeded = state.enemies.some(
    (enemy) => canBeHit(enemy) && hypot(enemy.x - hero.x, enemy.y - hero.y) < MONSTER_DISTANCE,
  );
  if (!isNeeded) {
    return false;
  }
  const count = 1 + Math.floor(rank / 4);
  const speed = hypot(hero.velocityX, hero.velocityY) || 1;
  for (let index = 0; index < count; index++) {
    // the first lands right behind the player, and the others to the side
    const spread = index === 0 ? 0 : 55;
    state.kegs.push({
      x: hero.x - (hero.velocityX / speed) * 18 + randomBetween(-spread, spread),
      y: hero.y - (hero.velocityY / speed) * 18 + randomBetween(-spread, spread),
      armingSeconds: ARMING_SECONDS,
      secondsLeft: KEG_SECONDS,
    });
  }
  state.kegs = state.kegs.slice(-maxKegs(rank));
  return true;
}

/** Lets kegs go off when something touches them, or when they are on fire near a monster. */
export function updateKegs(deltaSeconds: number) {
  if (state.kegs.length === 0) {
    return;
  }
  const rank = state.powers.kegs ?? 1;
  const radius = blastRadius(rank);
  for (const keg of state.kegs) {
    keg.secondsLeft -= deltaSeconds;
    keg.armingSeconds -= deltaSeconds;
    if (keg.secondsLeft <= 0 || keg.armingSeconds > 0) {
      continue;
    }
    const reach = isOnFire(keg) ? radius : TOUCH_DISTANCE;
    const isTouched = state.enemies.some(
      (enemy) =>
        canBeHit(enemy) && hypot(enemy.x - keg.x, enemy.y - keg.y) < reach + enemy.radius * 0.5,
    );
    if (isTouched) {
      blowUp(keg, rank, radius);
    }
  }
  state.kegs = state.kegs.filter((keg) => keg.secondsLeft > 0);
}

function isOnFire(keg: Keg) {
  if (!state.evolutions.burningWake) {
    return false;
  }
  return state.firePatches.some(
    (patch) => patch.isFriendly && hypot(patch.x - keg.x, patch.y - keg.y) < patch.radius + 12,
  );
}

function blowUp(keg: Keg, rank: number, radius: number) {
  keg.secondsLeft = 0;
  sounds.keg();
  emitParticles(keg.x, keg.y, KEG_COLOR, 10);
  explode(keg.x, keg.y, radius, blastDamage(rank), KEG_COLOR, { source: 'kegs', pushForce: 160 });
  if (state.evolutions.burningWake) {
    spreadFire(keg, radius);
  }
}

/** Chain blast: a ring of fire around the blast, as strong as the player's Burning wake. */
function spreadFire(keg: Keg, radius: number) {
  if (state.firePatches.length > MAX_FIRE_PATCHES) {
    return;
  }
  const rank = state.powers.burningWake ?? 1;
  const firstAngle = randomBetween(0, TAU);
  for (let index = 0; index < FLAMES_PER_BLAST; index++) {
    const angle = firstAngle + (index * TAU) / FLAMES_PER_BLAST;
    state.firePatches.push({
      x: keg.x + Math.cos(angle) * radius * 0.65,
      y: keg.y + Math.sin(angle) * radius * 0.65,
      radius: (30 + 2 * rank) * state.totals.area,
      secondsLeft: 2.6,
      damage: 15 + 4 * rank,
      isFriendly: true,
      source: 'chain blast',
    });
  }
}
