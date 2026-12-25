/** How and where the game runs, as far as the page can tell. */

/**
 * Adds practice fights to the start screen, and numbers for tuning to the end of a run: open the
 * game with `?practice` after the address.
 */
export function isPracticeEnabled() {
  return new URLSearchParams(self.location?.search).has('practice');
}

/** Whether this is the Android app, which shows the page under this address. See android/. */
export function isAndroidApp() {
  return self.location?.hostname === 'appassets.androidplatform.net';
}

/**
 * Whether the player plays with their fingers. Menus then leave out the keys. The dodge button in
 * css/style.css asks the same, so a player is always told about exactly one way to dodge.
 */
export function isTouchScreen() {
  return isAndroidApp() || Boolean(self.matchMedia?.('(pointer: coarse)').matches);
}
