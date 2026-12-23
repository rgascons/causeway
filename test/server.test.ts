/** The local server: saves must survive, and no other website may touch them. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { after, describe, test } from 'node:test';
import { startServer } from '../tools/server.ts';

const savesFolder = fs.mkdtempSync(path.join(os.tmpdir(), 'causeway-test-'));
const { server, port } = await startServer(0, savesFolder);
const baseUrl = `http://localhost:${port}`;

after(() => {
  server.close();
  fs.rmSync(savesFolder, { recursive: true });
});

async function load(urlPath: string): Promise<unknown> {
  const response = await fetch(baseUrl + urlPath);
  return response.json();
}

/** Tries to save something, and returns the status code. */
async function save(urlPath: string, body: string, contentType = 'application/json') {
  const headers = { 'content-type': contentType };
  const response = await fetch(baseUrl + urlPath, { method: 'PUT', headers, body });
  return response.status;
}

/** The status code for a request that is sent exactly as written; fetch would tidy up the path. */
function requestStatus(options: http.RequestOptions) {
  return new Promise<number | undefined>((resolve) => {
    http.get({ port, host: '127.0.0.1', ...options }, (response) => {
      response.resume();
      resolve(response.statusCode);
    });
  });
}

describe('saves', () => {
  test('come back as they went in, and missing ones are null', async () => {
    assert.equal(await load('/saves/save/bank'), null);
    assert.equal(await save('/saves/save/bank', '{"gold":5,"up":{"dmg":1}}'), 204);
    assert.deepEqual(await load('/saves/save/bank'), { gold: 5, up: { dmg: 1 } });
  });

  test('are left alone by a broken or oversized replacement', async (context) => {
    context.mock.method(console, 'error', () => {});
    await save('/saves/save/keep', '{"gold":7}');
    assert.equal(await save('/saves/save/keep', '{oops'), 500);
    assert.equal(await save('/saves/save/keep', `"${'x'.repeat(2_100_000)}"`), 413);
    assert.deepEqual(await load('/saves/save/keep'), { gold: 7 });
  });

  test('are an error when damaged, and not an empty save', async (context) => {
    context.mock.method(console, 'error', () => {});
    fs.mkdirSync(path.join(savesFolder, 'save'), { recursive: true });
    fs.writeFileSync(path.join(savesFolder, 'save', 'broken.json'), 'broken');
    assert.equal(await requestStatus({ path: '/saves/save/broken' }), 500);
  });

  test('cannot be reached from other websites', async () => {
    // a page on another site can only send a request like this one without asking first
    assert.equal(await save('/saves/save/bank', '{"gold":9}', 'text/plain'), 405);
    const headers = { host: 'evil.test' };
    assert.equal(await requestStatus({ path: '/saves/save/bank', headers }), 403);
  });
});

describe('the page', () => {
  test('is served with its styles, and its code as JavaScript', async () => {
    const page = await fetch(`${baseUrl}/`);
    assert.match(await page.text(), /<canvas id="game-canvas"/);

    const styles = await fetch(`${baseUrl}/css/style.css`);
    assert.equal(styles.headers.get('content-type'), 'text/css; charset=utf-8');

    const code = await fetch(`${baseUrl}/js/game/state.ts`);
    assert.equal(code.headers.get('content-type'), 'text/javascript; charset=utf-8');
    assert.doesNotMatch(await code.text(), /: RunState/);
  });

  test('is the only part of the project that is served', async () => {
    const privatePaths = [
      '/package.json',
      '/.git/config',
      '/js/../package.json',
      '/js/..%2f..%2fpackage.json',
      '/saves/save/..%2f..%2fpackage',
    ];
    for (const urlPath of privatePaths) {
      assert.equal(await requestStatus({ path: urlPath }), 404, urlPath);
    }
  });
});
