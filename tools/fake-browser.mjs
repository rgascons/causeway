// Just enough of a browser for the game to run in Node, with nothing drawn.
const ctx = new Proxy({}, {
  get: (t, k) => k in t ? t[k] : k === 'measureText' ? () => ({ width: 10 }) : () => ctx,
  set: (t, k, v) => { t[k] = v; return true; }
});
const element = () => ({
  style: {}, dataset: {}, textContent: '', innerHTML: '',
  classList: { add() { }, remove() { }, contains: () => false },
  addEventListener() { }, setPointerCapture() { }, blur() { },
  querySelector: () => element(), querySelectorAll: () => [], contains: () => false, getContext: () => ctx
});
const found = {}, g = globalThis;
Object.assign(g, { window: g, self: g, innerWidth: 1280, innerHeight: 800, devicePixelRatio: 1 });
g.addEventListener = () => { };
g.requestAnimationFrame = () => 0;
g.setTimeout = () => 0;
g.document = {
  querySelector: s => found[s] || (found[s] = element()), createElement: element,
  addEventListener() { }, hidden: false, activeElement: null
};
