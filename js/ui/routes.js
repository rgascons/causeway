// Choosing the way to the next map.
import { R } from '../core.js';
import { BOON, CLASH, CURSE, mapOf } from '../data/routes.js';
import { MAPTILES, TILES } from '../data/tiles.js';
import { tileOf } from '../draw/tiles.js';
import { ev } from '../log.js';
import { enter } from '../run.js';
import { S } from '../state.js';
import { show } from './dialog.js';

// three different places; new ones first, never the one just crossed
function routes() {
  const last = S.seen.at(-1), fresh = [], old = [];
  for (const k of MAPTILES) {
    if (k != last) {
      (S.seen.includes(k) ? old : fresh).push(k);
    }
  }
  const mix = a => a.map(v => [R(), v]).sort((a, b) => a[0] - b[0]).map(v => v[1]);
  const T = [...mix(fresh), ...mix(old)].slice(0, 3);
  const C = mix(Object.keys(CURSE));
  const B = mix(Object.keys(BOON));
  return T.map(tile => {
    const curse = C.pop(), i = B.findIndex(b => !(CLASH[curse] || []).includes(b));
    return { tile, curse, boon: B.splice(i, 1)[0] };
  });
}

export function openRoute(st) {
  const c = routes(), t0 = performance.now(), acts = {};
  S.routes = c;
  c.forEach((q, i) => acts[i + 1] = () => {
    ev('route', { to: mapOf(st) + 1, pick: q, offer: c, took: +((performance.now() - t0) / 1000).toFixed(1) });
    enter(st, q);
  });
  show(`<h2>Choose the way to map ${mapOf(st) + 1}</h2><div class="cards">${c.map((q, i) => {
    const T = TILES[q.tile];
    tileOf(T);
    return `<button class="card route" data-a="${i + 1}"><i style="background:${T.url ? `url(${T.url}) 0 0/84px` : T.g};border-color:${T.w[0]}"></i><strong>${T.n}</strong><span>${T.d}</span><div class="curse"><b>${CURSE[q.curse].n}</b><br>${CURSE[q.curse].t}</div><div class="boon"><b>${BOON[q.boon].n}</b><br>${BOON[q.boon].t}</div></button>`;
  }).join('')}</div><p>The curse and the boon last for that map only. You have ${Math.ceil(S.p.hp)} of ${S.m.maxhp} health. Pick one, or press 1, 2 or 3</p>`, acts);
  S.choices = null;
}
