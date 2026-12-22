// What is always on screen: health, level, gold, messages.
import { $ } from '../core.js';
import { SLOTS } from '../data/items.js';
import { POW } from '../data/powers.js';
import { BOON, CAMP, CURSE, MAPS, nameOf } from '../data/routes.js';
import { fighting } from '../enemies/boss.js';
import { S } from '../state.js';
import { mmss } from './screens.js';

export function say(t, sub) {
  const m = $('#msg');
  m.innerHTML = t + (sub ? `<span>${sub}</span>` : '');
  m.style.opacity = 1;
  S.msgT = sub ? 5 : 2.4;
}

const bar = $('#xp i'), hpI = $('.hp i'), hpB = $('.hp b');

export function hud() {
  bar.style.width = S.xp / S.need * 100 + '%';
  hpI.style.width = S.p.hp / S.m.maxhp * 100 + '%';
  hpB.textContent = Math.ceil(S.p.hp) + ' / ' + S.m.maxhp;
  $('#lvl').innerHTML = 'Level ' + S.lvl + ', ' + nameOf(S.stage).toLowerCase() + (S.stage == CAMP ? '' : ' of ' + MAPS) + (S.rt.curse ? `<div class="bad">${CURSE[S.rt.curse].n}</div><div class="good">${BOON[S.rt.boon].n}</div>` : '');
  $('#stats').innerHTML = `${mmss(S.t)}<br><span class="g">${S.gold} gold</span>`;
  const m = $('#road em');
  if (m) {
    m.style.left = S.prog * 100 + '%';
  }
  const b = $('#boss'), f = fighting();
  b.hidden = !f;
  if (f) {
    b.querySelector('i').style.width = (S.boss.e ? S.boss.e.hp / S.boss.e.max * 100 : 100) + '%';
  }
}

export function drawRoad() {
  $('#road').innerHTML = S.map.gates.map(g => `<span class="${g.boss ? 'boss' : g.open ? 'open' : ''}" style="left:${g.at / S.map.len * 100}%"></span>`).join('') + '<em></em>';
}

export function drawBar() {
  $('#pw').innerHTML = Object.entries(S.pow).map(([k, r]) => `<div class="ic ${S.evo[k] ? 'evo' : ''}">${POW[k].i}<small>${r}</small></div>`).join('');
  $('#it').innerHTML = Object.keys(SLOTS).map(k => `<div class="ic ${S.items[k] ? S.items[k].rare ? 'yellow' : 'blue' : 'none'}">${SLOTS[k].i}</div>`).join('');
}
