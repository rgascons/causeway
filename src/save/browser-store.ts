/**
 * Saving in the player's own browser, for when the game runs on a website. Nothing is sent
 * anywhere, and only the player's progress is kept, not the logs of their runs.
 */
import type { Store } from '../types/index.ts';

/** Goes in front of every name, because the whole website shares this storage. */
const PREFIX = 'causeway:';

/**
 * Opens the browser's storage, or returns null if it cannot be used. Some browsers block it in
 * private windows or in pages shown inside other sites, and then even looking at it is an error.
 */
export function openBrowserStore(getStorage = () => self.localStorage): Store | null {
  let storage: Storage;
  try {
    storage = getStorage();
    storage.setItem(`${PREFIX}test`, '1');
    storage.removeItem(`${PREFIX}test`);
  } catch {
    return null;
  }
  return {
    kind: 'browser',
    doc: (path) => ({
      get: async () => {
        const text = storage.getItem(PREFIX + path);
        // a damaged document has to be an error, or the game would write over it
        const data: unknown = text === null ? null : JSON.parse(text);
        return { exists: data !== null, data: () => data };
      },
      set: async (data) => storage.setItem(PREFIX + path, JSON.stringify(data)),
    }),
  };
}
