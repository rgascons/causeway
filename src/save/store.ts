/**
 * Where saves go. When the game runs from the local server, that is files on this computer. On a
 * website it is the player's browser. If neither works, progress lasts until the page is closed.
 */
import type { Store } from '../types/index.ts';
import { openBrowserStore } from './browser-store.ts';
import { openLocalStore } from './local-store.ts';

export let store: Store | null = null;

/** Whether the search for a store is over. Until then, not having one means nothing. */
export let hasLookedForStore = false;

/** Uses this store from now on. For tests. */
export function setStore(newStore: Store | null) {
  store = newStore;
  hasLookedForStore = true;
}

/** Whether logs of runs are kept. They are only for whoever works on the game. */
export function keepsRunLogs() {
  return store?.kind === 'files';
}

/** Finds a store, and calls back when the search is over, even if there is none. */
export async function connectStore(onFinished: () => void) {
  setStore((await openLocalStore()) ?? openBrowserStore());
  onFinished();
}
