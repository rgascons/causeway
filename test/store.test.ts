/** Where saves go: files with the local server, and the player's browser on a website. */
import { startTestRun } from './helpers.ts';
import assert from 'node:assert/strict';
import { afterEach, describe, test, type TestContext } from 'node:test';
import { openBrowserStore } from '../src/save/browser-store.ts';
import { saveRun } from '../src/save/log.ts';
import * as storeModule from '../src/save/store.ts';
import { openHelpScreen } from '../src/ui/help.ts';
import { openStartScreen } from '../src/ui/start.ts';
import { dialogElement } from '../src/ui/dialog.ts';

/** As much of the browser's storage as the game uses. */
function createStorage(content: Record<string, string> = {}) {
  const items = new Map(Object.entries(content));
  const storage = {
    getItem: (name: string) => items.get(name) ?? null,
    setItem: (name: string, value: string) => void items.set(name, value),
    removeItem: (name: string) => void items.delete(name),
  } as unknown as Storage;
  return { items, storage };
}

interface Page {
  hostname: string;
  storage?: Storage;
  /** What the server answers when the game asks for the saved bank. */
  respond?: () => Response;
}

/** Pretends that the page came from this server, and looks for a store. Returns its kind. */
async function connectFrom(context: TestContext, { hostname, storage, respond }: Page) {
  let requestCount = 0;
  context.mock.method(globalThis, 'fetch', async () => {
    requestCount++;
    if (!respond) {
      throw new Error('offline');
    }
    return respond();
  });
  Object.defineProperty(globalThis, 'location', {
    value: { hostname, search: '' },
    configurable: true,
  });
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true });
  let hasFinished = false;
  await storeModule.connectStore(() => {
    hasFinished = true;
  });
  assert.equal(hasFinished, true);
  return { kind: storeModule.store?.kind, requestCount };
}

const jsonResponse = (text: string, status = 200) =>
  new Response(text, { status, headers: { 'content-type': 'application/json' } });

afterEach(() => {
  storeModule.setStore(null);
  Reflect.deleteProperty(globalThis, 'location');
  Reflect.deleteProperty(globalThis, 'localStorage');
});

describe('the storage of a browser', () => {
  test('gives back what was saved, under a name that is clearly ours', async () => {
    const { items, storage } = createStorage({ theme: 'dark' });
    const store = openBrowserStore(() => storage)!;
    assert.equal((await store.doc('save/bank').get()).exists, false);

    await store.doc('save/bank').set({ gold: 12 });
    const saved = await openBrowserStore(() => storage)!
      .doc('save/bank')
      .get();
    assert.deepEqual(saved.data(), { gold: 12 });
    assert.deepEqual([...items.keys()], ['theme', 'causeway:save/bank']);
  });

  test('is not used if the browser blocks it', () => {
    const blocked = () => {
      throw new Error('SecurityError');
    };
    assert.equal(openBrowserStore(blocked), null);
    assert.equal(
      openBrowserStore(() => null as unknown as Storage),
      null,
    );
  });

  test('is an error when damaged, and not an empty save', async () => {
    const { storage } = createStorage({ 'causeway:save/bank': '{oops' });
    await assert.rejects(
      openBrowserStore(() => storage)!
        .doc('save/bank')
        .get(),
    );
  });
});

describe('the game saves', () => {
  test('in the browser on a website, without asking its server for anything', async (context) => {
    const { storage } = createStorage();
    const page = await connectFrom(context, { hostname: 'example.com', storage });
    assert.deepEqual(page, { kind: 'browser', requestCount: 0 });
  });

  test('in files with the local server, also when that is in trouble', async (context) => {
    const { storage } = createStorage();
    const page = { hostname: 'localhost', storage };
    const answers = [() => jsonResponse('null'), () => jsonResponse('', 500), undefined];
    for (const respond of answers) {
      assert.equal((await connectFrom(context, { ...page, respond })).kind, 'files');
    }
  });

  test('in the browser with a local server that is not ours', async (context) => {
    const { storage } = createStorage();
    const page = { hostname: 'localhost', storage };
    const answers = [
      () => new Response('Not found', { status: 404 }),
      // many servers for websites answer every address with their page
      () => new Response('<html>', { headers: { 'content-type': 'text/html' } }),
    ];
    for (const respond of answers) {
      assert.equal((await connectFrom(context, { ...page, respond })).kind, 'browser');
    }
  });
});

test('visitors can read where their progress goes, and nothing about logs or npm', async (context) => {
  const { storage, items } = createStorage();
  startTestRun().time = 100;
  await connectFrom(context, { hostname: 'example.com', storage });
  openHelpScreen(openStartScreen);
  assert.match(dialogElement.innerHTML, /saved in this browser/);
  assert.doesNotMatch(dialogElement.innerHTML, /npm|log of|recorded|does not let/);
  assert.equal(await saveRun(), false);
  assert.deepEqual([...items.keys()], [], 'no logs in their browser');

  await connectFrom(context, { hostname: 'example.com' });
  openStartScreen();
  assert.match(dialogElement.innerHTML, /does not let the game save/);
});
