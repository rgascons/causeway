// The camp: healing pool, store and gambling.
import { hyp, R } from '../core.js';
import { TUNE } from '../tuning.js';
import { snd } from '../sound.js';
import { makeItem, SLOTS } from '../data/items.js';
import { MAXR, POW } from '../data/powers.js';
import { healed, puff } from '../combat.js';
import { ev, slim } from '../log.js';
import { equip } from '../loot.js';
import { leave } from '../run.js';
import { S } from '../state.js';
import { show } from './dialog.js';
import { drawBar, say } from './hud.js';
import { hintLine, itemCard, openItem } from './levelup.js';

export function campStep(dt) {
  const p = S.p;
  for (const t of S.map.stations) {
    const d = hyp(p.x - t.x, p.y - t.y);
    if (d > t.r + 25) {
      t.in = false;
    }
    if (d < t.r && !t.in) {
      t.in = true;
      if (t.k == 'shop') return openShop();
      if (!t.used) {
        if (p.hp >= S.m.maxhp - .5) {
          say('You are already at full health');
        } else {
          t.used = true;
          S.num.push({ x: p.x, y: p.y, z: 60, v: '+' + Math.round(S.m.maxhp - p.hp), t: 1, g: 1 });
          healed(999, 'pool');
          puff(p.x, p.y, '#9be8ff', 18);
          snd.item();
          say('The pool runs dry');
        }
      }
    }
  }
  if (hyp(p.x - S.map.exit[0], p.y - S.map.exit[1]) < 60) {
    leave();
  }
}

const stock = () => {
  const ks = Object.keys(POW).filter(k => (S.pow[k] || 0) < MAXR), o = [];
  while (o.length < 3 && ks.length) {
    const k = ks.splice(R() * ks.length | 0, 1)[0];
    o.push({ k, sold: false });
  }
  return o;
};

function pay(n) {
  if (S.gold < n) return false;
  S.gold -= n;
  S.spent += n;
  snd.gold();
  return true;
}

export function openShop() {
  S.offers = S.offers || stock();
  const acts = { x: () => { }, escape: () => { }, p: () => { } };
  const gp = TUNE.gamblePrice(S.gambles);
  const slots = Object.keys(SLOTS);
  const cards = S.offers.map((o, i) => {
    const r = S.pow[o.k] || 0;
    const c = TUNE.powerPrice(r);
    const ok = !S.bought && r < MAXR && S.gold >= c;
    if (ok) {
      acts[i + 1] = () => {
        if (pay(c)) {
          S.pow[o.k] = r + 1;
          o.sold = S.bought = true;
          ev('buy', { pick: o.k, rank: r + 1, cost: c, offer: S.offers.map(q => q.k) });
          drawBar();
        }
        openShop();
      };
    }
    return `<button class="card" data-a="${i + 1}" ${ok ? '' : 'disabled'}>${POW[o.k].i}<strong>${POW[o.k].n}</strong><span>${o.sold ? 'Sold' : r ? `Rank ${r} to ${r + 1}` : 'New power'}</span><div>${r ? POW[o.k].up(r + 1) : POW[o.k].first}</div>${hintLine(o.k)}<b class="cost">${S.bought ? '' : c + ' gold (' + (i + 1) + ')'}</b></button>`;
  }).join('');
  slots.forEach((k, i) => {
    if (S.gold >= gp) {
      acts[i + 4] = () => {
        pay(gp);
        S.gambles++;
        const it = makeItem(R() < .3, k);
        ev('gamble', { cost: gp, ...slim(it) });
        S.items[k] ? openItem(it, openShop) : (snd.item(), equip(it), openFound(it));
      };
    }
  });
  if (S.gold >= TUNE.reroll && !S.bought) {
    acts.r = () => {
      pay(TUNE.reroll);
      ev('reroll', {});
      S.offers = stock();
      openShop();
    };
  }
  show(`<h2>Camp store</h2><p><b class="gold">${S.gold} gold.</b> ${S.bought ? 'That was the one power for this visit.' : 'You can buy one power per visit.'} Gold you keep pays for permanent upgrades, but dying costs half of it.</p>
  <div class="cards">${cards}</div><h3>Gamble: an unknown item, 3 in 10 are yellow</h3><div class="row">${slots.map((k, i) => `<button class="go alt" data-a="${i + 4}" ${S.gold >= gp ? '' : 'disabled'}>${k[0].toUpperCase() + k.slice(1)}, ${gp} gold (${i + 4})</button>`).join('')}</div>
  <div class="row"><button class="go alt" data-a="r" ${S.gold >= TUNE.reroll && !S.bought ? '' : 'disabled'}>New powers, ${TUNE.reroll} gold (R)</button><button class="go" data-a="x">Leave (X)</button></div>`, acts);
  S.choices = null;
  S.shop = true;
}

function openFound(it) {
  show(`<h2>You won</h2><div class="cards one">${itemCard(it, 'Equipped')}</div><button class="go" data-a="g">Back to the store (Enter)</button>`, { g: openShop, x: openShop });
}
