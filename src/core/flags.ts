/** Switches in the address of the page, for things that are not part of the normal game. */

/**
 * Adds practice fights to the start screen, and numbers for tuning to the end of a run: open the
 * game with `?practice` after the address.
 */
export function isPracticeEnabled() {
  return new URLSearchParams(self.location?.search).has('practice');
}
