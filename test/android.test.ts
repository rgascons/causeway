/** What the Android app in android/ relies on: its address, and Escape as the phone's back button. */
import { startTestRun } from './helpers.ts';
import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { readFileSync } from 'node:fs';
import { state } from '../src/game/state.ts';
import { bindInput } from '../src/input.ts';
import { setStore } from '../src/save/store.ts';
import { openBrowserStore } from '../src/save/browser-store.ts';
import { openNewRun } from '../src/ui/acts.ts';
import { acceptInputAfter, dialogElement, openDialog } from '../src/ui/dialog.ts';
import { openHelpScreen } from '../src/ui/help.ts';
import { openStartScreen } from '../src/ui/start.ts';

const activitySource = readFileSync(
  new URL(
    '../android/app/src/main/java/io/github/rgascons/causeway/GameActivity.java',
    import.meta.url,
  ),
  'utf8',
);

type KeyHandler = (event: object) => void;

/** Listens the way the page does, and returns what handles a key. */
function captureKeyHandler() {
  const handlers = new Map<string, KeyHandler>();
  const original = globalThis.addEventListener;
  globalThis.addEventListener = ((type: string, handler: KeyHandler) => {
    handlers.set(type, handler);
  }) as typeof globalThis.addEventListener;
  bindInput();
  globalThis.addEventListener = original;
  return handlers.get('keydown')!;
}

const handleKeyDown = captureKeyHandler();

/** Presses the phone's back button. Returns whether the game had a use for it. */
function goBack() {
  let isUsed = false;
  handleKeyDown({ key: 'Escape', preventDefault: () => (isUsed = true) });
  return isUsed;
}

afterEach(() => {
  setStore(null);
  Reflect.deleteProperty(globalThis, 'location');
});

test('going back pauses a run, and then resumes it', () => {
  startTestRun();
  assert.equal(goBack(), true);
  assert.match(dialogElement.innerHTML, /Paused/);
  acceptInputAfter(0);
  assert.equal(goBack(), true);
  assert.equal(state.dialogActions, null);
});

test('going back from choosing a run leads to the start screen, and from there out', () => {
  startTestRun();
  openStartScreen();
  openNewRun();
  assert.equal(state.openScreen, 'acts');
  acceptInputAfter(0);
  assert.equal(goBack(), true);
  assert.equal(state.openScreen, 'start');
  assert.equal(goBack(), false);
});

test('going back does not skip a choice', () => {
  startTestRun();
  openDialog('Choose', { 1: () => {} });
  acceptInputAfter(0);
  assert.equal(goBack(), false);
  assert.ok(state.dialogActions, 'the dialog is still open');
});

test('players of the app read how to play with their fingers', () => {
  const hostname = /HOST = "(.+)"/.exec(activitySource)![1];
  Object.defineProperty(globalThis, 'location', {
    value: { hostname, search: '' },
    configurable: true,
  });
  setStore(openBrowserStore(() => ({ setItem() {}, removeItem() {} }) as unknown as Storage));
  openStartScreen();
  assert.match(dialogElement.innerHTML, /Hold and drag/);
  assert.doesNotMatch(dialogElement.innerHTML, /WASD/);
  openHelpScreen(openStartScreen);
  assert.match(dialogElement.innerHTML, /saved on this device/);
  assert.match(dialogElement.innerHTML, /Dodge button/);
  assert.doesNotMatch(dialogElement.innerHTML, /WASD|browser/);
});
