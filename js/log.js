// The run log, saved with the page (or in saves/ when played locally) so runs can be reviewed.
import { R } from './core.js';
import { loadBank } from './bank.js';
import { openLocalSave } from './local-save.js';
import { S } from './state.js';

const VERSION = '15';
export let db = null, saving = false, again = false;
export const setDb = d => { db = d; };
export const slim = it => ({ n: it.n, slot: it.slot, rare: !!it.rare, s: it.s, a: it.a });

export function newRec() {
  return { id: Date.now().toString(36) + Math.floor(R() * 1e6).toString(36), v: VERSION, at: Date.now(), from: 'start', ev: [], hp: [], maps: [] };
}

export function ev(k, d) {
  if ('pick stat rest item pack buy gamble'.includes(k)) {
    reward();
  }
  if (S.rec.ev.length < 900) {
    S.rec.ev.push({ t: +S.t.toFixed(1), m: S.stage, k, ...d });
  }
}

function reward() {
  const c = S.pc;
  c.gap = Math.max(c.gap, S.t - c.rew);
  c.rew = S.t;
}

export function pace() {
  const c = S.pc, s = S.t - S.t0;
  return {
    kps: +((S.kills - c.k0) / Math.max(1, s)).toFixed(1), quiet: Math.round(c.quiet / Math.max(1, c.n) * 100), yellow: Math.round(c.yellow / Math.max(1, s) * 100), gap: Math.round(Math.max(c.gap, S.t - c.rew)), first: +((c.q.slice(0, 12).at(-1) ?? S.kills - c.k0) / Math.max(1, Math.min(60, s))).toFixed(1)
  };
}

export function sample(dt) {
  if (S.E.some(e => e.elite == 'yellow' && !e.sleep)) {
    S.pc.yellow += dt;
  }
  S.smT = (S.smT || 0) - dt;
  if (S.smT > 0) return;
  S.smT = 5;
  S.pc.n++;
  if (S.kills - S.lastK <= 3) {
    S.pc.quiet++;
  }
  S.lastK = S.kills;
  S.pc.q.push(S.kills - S.pc.k0);
  S.rec.hp.push([Math.round(S.t), S.stage, Math.round(S.prog * 100), Math.round(S.p.hp), S.m.maxhp, S.lvl, S.gold, S.kills, S.E.filter(e => !e.sleep).length, Math.round(S.win / 5)]);
  S.win = 0;
  if (S.rec.hp.length % 6 == 0) {
    save();
  }
}
const rnd = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Math.round(v)]));

export function mapLog() {
  S.rec.maps.push({
    pace: pace(), ...S.rt, m: S.stage, secs: Math.round(S.t - S.t0), lvls: S.lvl - S.l0, reach: Math.round(S.best * 100), dealt: rnd(S.dealt), taken: rnd(S.taken), hits: { ...S.hits }, healed: rnd(S.healed), dashes: S.dashes, dodged: { ...S.dodged }, attacks: { ...S.acts }, stats: { ...S.stats }, pow: { ...S.pow }, evo: Object.keys(S.evo), items: Object.values(S.items).map(slim), gold: S.gold
  });
}

export async function save() {
  if (!db || S.t < 3) return false;
  if (saving) {
    again = true;
    return true;
  }
  saving = true;
  let ok = false;
  const q = S.rec;
  try {
    await db.doc('runs/' + q.id).set({
      at: q.at, v: q.v, from: q.from, result: q.result || 'playing', lvl: S.lvl, secs: Math.round(S.t), gold: S.gold, stage: S.stage, reach: Math.round(S.best * 100), log: JSON.stringify(q)
    });
    ok = true;
  } catch { }
  saving = false;
  if (again) {
    again = false;
    return save();
  }
  return ok;
}

// online the page has a database; from the local server, saves are files on this computer
(self.claude?.use ? self.claude.use('db') : openLocalSave()).then(d => {
  if (d) {
    db = d;
    loadBank();
  }
}).catch(() => { });
