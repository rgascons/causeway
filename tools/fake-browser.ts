/**
 * Just enough of a browser for the game to run in Node, with nothing drawn. Import this before
 * anything from src/.
 */

/** A canvas context that accepts every call and remembers every property. */
function createFakeContext(): object {
  const properties: Record<string | symbol, unknown> = {
    measureText: () => ({ width: 10 }),
  };
  const context: object = new Proxy(properties, {
    get: (target, key) => (key in target ? target[key] : () => context),
  });
  return context;
}

function createFakeElement(): object {
  const context = createFakeContext();
  return {
    style: {},
    dataset: {},
    textContent: '',
    innerHTML: '',
    classList: { add() {}, remove() {}, toggle: () => false, contains: () => false },
    addEventListener() {},
    setPointerCapture() {},
    blur() {},
    contains: () => false,
    querySelector: createFakeElement,
    querySelectorAll: () => [],
    getContext: () => context,
  };
}

/** Elements that were looked up, so that looking twice gives the same one. */
const elements = new Map<string, object>();

function findElement(selector: string) {
  const element = elements.get(selector) ?? createFakeElement();
  elements.set(selector, element);
  return element;
}

Object.assign(globalThis, {
  window: globalThis,
  self: globalThis,
  innerWidth: 1280,
  innerHeight: 800,
  devicePixelRatio: 1,
  addEventListener() {},
  // nothing runs by itself: tests and bots call the game's functions one by one
  requestAnimationFrame: () => 0,
  setTimeout: () => 0,
  document: {
    querySelector: findElement,
    createElement: createFakeElement,
    body: createFakeElement(),
    fonts: { load: async () => [] },
    addEventListener() {},
    hidden: false,
    activeElement: null,
  },
});
