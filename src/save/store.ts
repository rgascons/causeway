/**
 * Where saves go. When the game runs from the local server, that is files on this computer.
 * Anywhere else there is no store, and progress lasts until the page is closed.
 */
import type { Store } from '../types/index.ts';
import { openLocalStore } from './local-store.ts';

export let store: Store | null = null;

/** Uses this store from now on. For tests. */
export function setStore(newStore: Store | null) {
  store = newStore;
}

/** Finds a store, and calls back once there is one. */
export async function connectStore(onConnected: () => void) {
  try {
    store = await openLocalStore();
  } catch {
    store = null;
  }
  if (store) {
    onConnected();
  }
}
