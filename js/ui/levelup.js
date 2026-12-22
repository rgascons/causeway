// Level-up choices and new items.
import { R } from '../core.js';
import { TUNE } from '../tuning.js';
import { snd } from '../sound.js';
import { EVO } from '../data/evolutions.js';
import { itemLines, SLOTS } from '../data/items.js';
import { MAXR, POW } from '../data/powers.js';
import { STAT } from '../data/stats.js';
import { heal, healMul } from '../combat.js';
import { evoHint, evolve, evoReady } from '../evolutions.js';
import { ev, slim } from '../log.js';
import { equip } from '../loot.js';
import { recalc } from '../run.js';
import { S } from '../state.js';
import { show } from './dialog.js';
import { drawBar } from './hud.js';

function openStat(L) {
  const t0 = performance.now();
  const ks = Object.keys(STAT).filter(k => !STAT[k].rare);
  const c = [];
  const acts = {};
  while (c.length < 3) {
    c.push(ks.splice(R() * ks.length | 0, 1)[0]);
  }
  if (S.m.dashes < TUNE.dashMax && R() < TUNE.dashRare) {
    c[R() * 3 | 0] = 'dash';
  }
  c.forEach((k, i) => acts[i + 1] = () => {
    const m = S.m.maxhp;
    S.stats[k] = (S.stats[k] || 0) + 1;
    recalc();
    S.p.hp += S.m.maxhp - m;
    ev('stat', { lvl: L, offer: c, pick: k, took: +((performance.now() - t0) / 1000).toFixed(1) });
  });
  S.choices = c;
  show(`<h2>Level ${L}</h2><div class="cards stats">${c.map((k, i) => `<button class="card ${STAT[k].rare ? 'yellow' : ''}" data-a="${i + 1}"><strong>${STAT[k].n}</strong><div>${STAT[k].t}</div><span>${STAT[k].rare ? 'Rare' : S.stats[k] ? 'Taken ' + S.stats[k] + (S.stats[k] > 1 ? ' times' : ' time') : ''}</span></button>`).join('')}</div><p>Pick a stat, or press 1, 2 or 3</p>`, acts);
}

export const hintLine = k => evoHint(k) ? `<em class="hint">${evoHint(k)}</em>` : '';

const evoCard = (k, key) => `<button class="card evolve" data-a="${key}">${POW[k].i}<strong>${EVO[k].n}</strong><span>Evolved from ${POW[k].n}</span>${EVO[k].t}</button>`;

export function openLevel(first) {
  if (!first) {
    S.lvlq--;
  }
  snd.level();
  const L = S.lvl - S.lvlq;
  if (L % 2 && !first) return openStat(L);
  const t0 = performance.now();
  const evo = first ? [] : evoReady().slice(0, 2); // a ready evolution always takes one of the three places
  const have = Object.keys(POW).filter(k => (S.pow[k] || 0) < MAXR);
  const c = evo.map(k => 'evo:' + k);
  while (c.length < 3 && have.length) {
    c.push(have.splice(R() * have.length | 0, 1)[0]);
  }
  const acts = {};
  if (!c.length) {
    S.p.hp = Math.min(S.m.maxhp, S.p.hp + 20);
    return;
  }
  c.forEach((k, i) => acts[i + 1] = () => {
    if (i < evo.length) {
      evolve(evo[i]);
      ev('evolve', { lvl: L, offer: c, pick: evo[i], took: +((performance.now() - t0) / 1000).toFixed(1) });
      drawBar();
      return;
    }
    S.pow[k] = (S.pow[k] || 0) + 1;
    ev('pick', { lvl: L, offer: c, pick: k, rank: S.pow[k], took: +((performance.now() - t0) / 1000).toFixed(1) });
    drawBar();
  });
  S.choices = c;
  const rest = !first && S.p.hp < S.m.maxhp * TUNE.restBelow;
  const amt = Math.round(S.m.maxhp * TUNE.restHeal);
  if (rest) {
    acts[4] = () => {
      ev('rest', { lvl: L, hp: Math.round(S.p.hp), offer: c });
      heal(amt, 'rest');
    };
  }
  show(`<h2>${first ? 'Choose a power to start with' : 'Level ' + L}</h2><div class="cards">${c.map((k, i) => {
    if (i < evo.length) return evoCard(evo[i], i + 1);
    const r = S.pow[k] || 0;
    return `<button class="card" data-a="${i + 1}">${POW[k].i}<strong>${POW[k].n}</strong><span>${r ? `Rank ${r} to ${r + 1}` : 'New power'}</span>${r ? POW[k].up(r + 1) : POW[k].first}${hintLine(k)}</button>`;
  }).join('')}</div>${rest ? `<button class="card rest" data-a="4"><strong>Heal ${Math.round(amt * healMul())} health instead</strong><span>You are at ${Math.ceil(S.p.hp)} of ${S.m.maxhp}. You give up this power for good.</span></button>` : ''}<p>Click one, or press ${rest ? '1 to 4' : '1, 2 or 3'}</p>`, acts);
}

export function itemCard(it, t) {
  return `<div class="card ${it.rare ? 'yellow' : 'blue'}">${SLOTS[it.slot].i}<span>${t}</span><strong>${it.n}</strong><div>${itemLines(it).join('<br>')}</div></div>`;
}

export function openItem(it = S.itemq.shift(), back = () => { }) {
  const o = S.items[it.slot], g = it.rare ? 25 : 12;
  show(`<h2>New ${it.slot}</h2><div class="cards">${itemCard(o, 'Wearing')}${itemCard(it, 'Found')}</div><button class="go" data-a="e">Equip (E)</button><button class="go alt" data-a="q">Salvage for ${g} gold (Q)</button>`, {
    e: () => {
      ev('item', { ...slim(it), did: 'equip', over: slim(o) });
      equip(it);
      back();
    }, q: () => {
      ev('item', { ...slim(it), did: 'salvage', kept: slim(o) });
      S.gold += g;
      back();
    }
  });
  S.choices = null;
}
