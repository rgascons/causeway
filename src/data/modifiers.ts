/** Elite modifiers. What each does is in enemies/modifiers.ts. */
import type { Modifier, ModifierId } from '../types/index.ts';
import { keysOf, random, takeRandom } from '../core/utils.ts';

export const MODIFIERS: Record<ModifierId, Modifier> = {
  burning: { name: 'Burning', color: '#ff7a3d' },
  freezing: { name: 'Freezing', color: '#9be8ff' },
  blinking: { name: 'Blinking', color: '#e29bff' },
  leeching: { name: 'Leeching', color: '#ff4d6d' },
};

/** Shown on yellow elites that leap. Those with Blinking teleport instead. */
export const LEAPING: Modifier = { name: 'Leaping', color: '#c9f27b' };

/** Picks different modifiers at random, leaving out any in `excluded`. */
export function pickModifiers(count: number, excluded: ModifierId[] = []): ModifierId[] {
  const available = keysOf(MODIFIERS).filter((id) => !excluded.includes(id));
  return Array.from({ length: count }, () => takeRandom(available));
}

/**
 * Picks modifiers for a yellow elite. At most half of them blink, so that the rest leap, however
 * many modifiers they have. One with all four that does not blink has to do with three.
 */
export function pickYellowModifiers(count: number): ModifierId[] {
  const total = keysOf(MODIFIERS).length;
  const others = pickModifiers(Math.min(count, total - 1), ['blinking']);
  const isBlinking = random() < Math.min(0.5, count / total);
  if (!isBlinking) {
    return others;
  }
  return ['blinking', ...others.slice(0, count - 1)];
}
