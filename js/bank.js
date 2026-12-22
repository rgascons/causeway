// Banked gold and permanent upgrades: prices, loading and saving.
import { db } from './log.js';
import { S } from './state.js';
import { openStart, openUp } from './ui/screens.js';

export const UPS = {
  dmg: { n: 'Might', v: 15, max: 5, c: 250, t: '+15% damage' }, hp: { n: 'Vigour', v: 25, max: 5, c: 200, t: '+25 health' },
  cd: { n: 'Haste', v: 8, max: 5, c: 250, t: 'Powers recharge 8% faster' }, area: { n: 'Reach', v: 10, max: 4, c: 200, t: '+10% power size' },
  spd: { n: 'Stride', v: 5, max: 4, c: 200, t: '+5% move speed' }, regen: { n: 'Mending', v: .4, max: 4, c: 200, t: 'Recover 0.4 more health per second' },
  gold: { n: 'Greed', v: 25, max: 4, c: 200, t: '+25% gold' }, xp: { n: 'Wisdom', v: 12, max: 4, c: 250, t: '+12% XP' },
  head: { n: 'Head start', v: 1, max: 3, c: 400, t: 'Choose one more power at the start' }, wind: { n: 'Second wind', v: 1, max: 1, c: 1500, t: 'Once per run, survive death at half health' }
};

const rankCost = (k, n) => UPS[k].c * n * (n + 1) / 2; // rank n: 1, 3, 6, 10, 15 times the first

export const upPrice = k => rankCost(k, (bank.up[k] || 0) + 1);

export const upPaid = k => {
  let a = 0;
  for (let n = bank.up[k] || 0; n > 0; n--) {
    a += rankCost(k, n);
  }
  return a;
};
export let bank = { gold: 0, up: {} }, bankOk = false, bankBusy = false, bankAgain = false, bankBad = false;
export const setBank = b => { bank = b; };

// banked gold and upgrades: never written before the stored copy has been read
export async function loadBank() {
  if (!db || bankOk) return;
  let again = true;
  try {
    const s = await db.doc('save/bank').get();
    const o = await db.doc('save/owed').get();
    if (!s.metadata?.fromCache && !o.metadata?.fromCache) {
      const d = s.exists ? s.data() : {};
      bank.gold += +d.gold || 0;
      for (const k in UPS) {
        const n = Math.max(bank.up[k] || 0, Math.min(UPS[k].max, +(d.up || {})[k] || 0));
        if (n) {
          bank.up[k] = n;
        }
      }
      bank.got = String(d.got || '');
      const w = o.exists ? o.data() : {};
      if (w.id && w.id !== bank.got) {
        bank.gold += +w.gold || 0;
        bank.got = String(w.id);
      }
      bankOk = true;
      again = false;
      if (!s.exists || bank.gold !== d.gold) {
        saveBank();
      }
      if (S.screen == 'start') {
        openStart();
      }
      if (S.screen == 'up') {
        openUp();
      }
    }
  } catch { }
  if (again) {
    setTimeout(loadBank, 3000);
  }
}

export async function saveBank() {
  if (!db || !bankOk) return;
  if (bankBusy) {
    bankAgain = true;
    return;
  }
  bankBusy = true;
  try {
    await db.doc('save/bank').set({ gold: bank.gold, up: { ...bank.up }, got: bank.got || '', at: Date.now() });
    bankBad = false;
  } catch {
    bankBad = true;
  }
  bankBusy = false;
  if (bankAgain) {
    bankAgain = false;
    return saveBank();
  }
}
