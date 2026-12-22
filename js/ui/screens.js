// Start, end, pause and permanent upgrade screens.
import { $ } from '../core.js';
import { snd } from '../sound.js';
import { BOON, CAMP, CURSE, MAPS, nameOf } from '../data/routes.js';
import { STAT } from '../data/stats.js';
import { bank, bankBad, bankOk, saveBank, upPaid, upPrice, UPS } from '../bank.js';
import { BOSS, fighting } from '../enemies/boss.js';
import { db, mapLog, pace, save } from '../log.js';
import { newRun, practice, sampleBuild } from '../run.js';
import { S } from '../state.js';
import { armIn, show } from './dialog.js';
import { hud } from './hud.js';
import { itemCard } from './levelup.js';

export const mmss = t => (t / 60 | 0) + ':' + String(t % 60 | 0).padStart(2, '0');

export function finish(win, quit) {
  S.over = true;
  const earned = S.gold - Math.max(0, (S.gift || 0) - S.spent);
  const lost = win ? 0 : Math.ceil(earned / 2);
  const kept = earned - lost;
  const rows = S.log.filter(q => q.p);
  if (!win) {
    mapLog();
  }
  bank.gold += kept;
  S.rec.kept = kept;
  saveBank();
  S.rec.result = win ? 'won' : quit ? 'quit' : 'died';
  if (!win && !quit) {
    S.rec.killer = S.lastHit;
  }
  const wait = save();
  if (win) {
    snd.level();
  } else {
    rows.push({ p: pace(), n: nameOf(S.stage), t: S.t - S.t0, l: S.lvl - S.l0, f: S.fights.length ? S.fights.reduce((a, b) => a + b, 0) / S.fights.length : 0 });
  }
  hud();
  show(`<h1>${win ? 'You beat the act' : quit ? 'Run ended' : 'You fell'}</h1><p>${win ? `${BOSS.n} fell in ${mmss(S.boss.end - S.boss.t0)}. ` : fighting() ? `${BOSS.n} had ${Math.ceil(S.boss.e ? S.boss.e.hp / S.boss.e.max * 100 : 100)}% of his health left. ` : S.stage == CAMP ? 'You stopped at the camp. ' : `You got ${Math.round(S.best * 100)}% of the way across ${nameOf(S.stage).toLowerCase()} of ${MAPS}. `}<b class="gold">${kept} gold banked</b>${win ? ', all of it' : `, ${lost} lost`}. You now have ${bank.gold} to spend.${S.gift ? ' Leftover starter gold from practice does not count.' : ''}${S.rec.from == 'boss' ? ' The boss drops a quarter of his usual gold in practice.' : ''}</p>
  <div class="wide"><table><thead><tr><th></th>${rows.map(q => `<th>${q.n}</th>`).join('')}</tr></thead><tbody>${[['Time', q => mmss(q.t)], ['Levels gained', q => q.l], ['Average gate fight', q => q.f ? Math.round(q.f) + ' s' : 'none won'], ['Kills per second', q => q.p.kps], ['Quiet time', q => q.p.quiet + '%'], ['Longest wait for a reward', q => q.p.gap + ' s']].map(([n, f]) => `<tr><th>${n}</th>${rows.map(q => `<td>${f(q)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
  <dl>${[['Final level', S.lvl], ['Kills', S.kills], ['Elites killed', S.elites], ['Gold spent', S.spent], ['Gold banked', kept], ['Total time', mmss(S.t)]].map(a => `<div><dt>${a[0]}</dt><dd>${a[1]}</dd></div>`).join('')}</dl>
  <p id="saved">${db ? 'Saving this run...' : 'This run was not recorded. Runs are only saved on claude.ai while signed in, or when played with npm start.'}</p>
  <button class="go" data-a="u">Spend gold (U)</button><button class="go alt" data-a="r">New run (R)</button>`, { r: newRun, u: openUp, g: openUp });
  if (db) {
    wait.then(ok => {
      const e = $('#saved');
      if (e) {
        e.textContent = ok ? 'This run was recorded for tuning.' : 'This run could not be saved.';
      }
    });
  }
}

const bankLine = () => db && !bankOk ? 'Loading your saved gold...' : bankBad ? 'Your gold could not be saved. It will be tried again after your next purchase or run.' : db ? '' : 'Gold and upgrades last until you close this page. They are only saved on claude.ai while signed in, or when played with npm start.';

export function openStart() {
  const some = bank.gold > 0 || Object.keys(bank.up).length;
  show(`<h1>Causeway</h1><p>Cross five maps, each harder than the last, with one camp after map 3 and a boss at the end. Attacks fire on their own, so your job is where to stand and when to move. Between maps you choose the way on: a place, a curse and a boon. A power at rank 5 can evolve if you also own its partner.</p>
  <p><b>WASD, arrow keys, or hold and drag</b> to move. <b>Space</b> dodges: you can't be hurt while dashing, then it needs 2.5 seconds. <b>P</b> pauses, <b>M</b> mutes.</p>
  <p>Kill the elites at a gate to open it and gain a level. Stand on a shrine to call an elite that carries double gold. Gold you bring back buys permanent upgrades. Dying costs half of it. Your runs are recorded privately for tuning.</p>
  ${some ? `<p><b class="gold">${bank.gold} gold banked</b></p>` : ''}<p>${bankLine()}</p>
  <button class="go" data-a="g">Start (Enter)</button>${some ? '<button class="go alt" data-a="u">Upgrades (U)</button>' : ''}<button class="go alt" data-a="c">Practice the last two maps (C)</button><button class="go alt" data-a="b">Fight the boss (B)</button>`, { b: () => practice(sampleBuild(true), true), g: newRun, u: openUp, c: () => practice(sampleBuild()) });
  S.screen = 'start';
}

export function openUp() {
  const ks = Object.keys(UPS);
  const acts = { g: newRun, x: openStart, p: openStart };
  const ok = !db || bankOk;
  const cards = ks.map((k, i) => {
    const u = UPS[k];
    const n = bank.up[k] || 0;
    const c = upPrice(k);
    const key = (i + 1) % 10;
    const can = ok && n < u.max && bank.gold >= c;
    if (can) {
      acts[key] = () => {
        bank.gold -= c;
        bank.up[k] = n + 1;
        snd.gold();
        saveBank();
        openUp();
      };
    }
    return `<button class="card" data-a="${key}" ${can ? '' : 'disabled'}><strong>${u.n}</strong><div>${u.t}</div><span class="pips" aria-label="${n} of ${u.max} bought">${'<i class="full"></i>'.repeat(n)}${'<i></i>'.repeat(u.max - n)}</span><b class="cost">${n < u.max ? c + ' gold (' + key + ')' : 'Complete'}</b></button>`;
  }).join('');
  const spent = ks.reduce((a, k) => a + upPaid(k), 0);
  if (spent && ok) {
    acts.z = () => {
      bank.gold += spent;
      bank.up = {};
      saveBank();
      openUp();
    };
  }
  show(`<h2>Permanent upgrades</h2><p><b class="gold">${bank.gold} gold.</b> ${bankLine()}</p><div class="cards ups">${cards}</div><button class="go" data-a="g">Start a run (Enter)</button><button class="go alt" data-a="x">Back (X)</button>${spent ? `<button class="go alt" data-a="z">Refund all ${spent} gold (Z)</button>` : ''}`, acts);
  armIn(90);
  S.screen = 'up';
}

export function openPause() {
  show(`<h2>Paused</h2>${S.rt.curse ? `<p><b class="bad">${CURSE[S.rt.curse].t}.</b> <b class="good">${BOON[S.rt.boon].t}.</b></p>` : ''}<p>${Object.values(S.items).length ? '' : 'You have no items yet. Elites drop them.'} ${Object.entries(S.stats).map(([k, n]) => STAT[k].n + ' ' + n).join(', ')}</p><div class="cards">${Object.values(S.items).map(i => itemCard(i, i.slot[0].toUpperCase() + i.slot.slice(1))).join('')}</div><button class="go" data-a="g">Resume (P)</button><button class="go alt" data-a="e">End the run and keep half the gold (E)</button>`, { g: () => { }, p: () => { }, e: () => finish(false, true) });
}
