/**
 * Where saves go. Online that is the database the page is given; when the game runs from the
 * local server it is files on this computer. Anywhere else there is no store, and progress lasts
 * until the page is closed.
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
  const openHostedStore = self.claude?.use;
  try {
    store = await (openHostedStore ? openHostedStore('db') : openLocalStore());
  } catch {
    store = null;
  }
  if (store) {
    onConnected();
  }
}
