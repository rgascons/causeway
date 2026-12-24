/** What the address of the page says about how the game runs. */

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
