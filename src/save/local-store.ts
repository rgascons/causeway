/** Saving through the local server in tools/, which keeps every document as a file in saves/. */
import type { Store } from '../types/index.ts';

function isOnThisComputer() {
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

/**
 * Whether the server that sent this page keeps saves. Only a clear no counts: if ours is in
 * trouble, the game has to wait for it, and must not start over somewhere else.
 */
async function doesServerKeepSaves() {
  try {
    const response = await fetch('/saves/save/bank');
    const isJson = response.headers.get('content-type')?.startsWith('application/json');
    const isOtherServer = response.status === 404 || (response.ok && !isJson);
    return !isOtherServer;
  } catch {
    return true;
  }
}

/** Opens the local store, or returns null when the page did not come from the local server. */
export async function openLocalStore(): Promise<Store | null> {
  if (!isOnThisComputer() || !(await doesServerKeepSaves())) {
    return null;
  }
  return {
    kind: 'files',
    doc: (path) => ({
      get: () => readDocument(path),
      set: (data) => writeDocument(path, data),
    }),
  };
}
