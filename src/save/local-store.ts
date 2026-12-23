/** Saving through the local server in tools/, which keeps every document as a file in saves/. */
import type { Store } from '../types/index.ts';

function isLocalServer() {
  return ['localhost', '127.0.0.1'].includes(self.location?.hostname);
}

async function readDocument(path: string) {
  const response = await fetch(`/saves/${path}`);
  if (!response.ok) {
    throw new Error(`Could not read ${path}`);
  }
  const data: unknown = await response.json();
  return { exists: data !== null, data: () => data };
}

async function writeDocument(path: string, data: object) {
  const response = await fetch(`/saves/${path}`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!response.ok) {
    throw new Error(`Could not save ${path}`);
  }
}

/** Opens the local store, or returns null when the page did not come from the local server. */
export async function openLocalStore(): Promise<Store | null> {
  if (!isLocalServer()) {
    return null;
  }
  // fails when another local server is running that does not keep saves
  await readDocument('save/bank');
  return {
    doc: (path) => ({
      get: () => readDocument(path),
      set: (data) => writeDocument(path, data),
    }),
  };
}
