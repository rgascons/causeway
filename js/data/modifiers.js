// Elite modifiers, such as Burning or Blinking.
import { R } from '../core.js';

export const MODS = {
  burning: { n: 'Burning', c: '#ff7a3d' }, freezing: { n: 'Freezing', c: '#9be8ff' }, blinking: { n: 'Blinking', c: '#e29bff' }, leeching: { n: 'Leeching', c: '#ff4d6d' }
};

export const LEAPING = { n: 'Leaping', c: '#c9f27b' }; // shown on yellow elites that leap; those with Blinking teleport instead

// at most half the yellows blink; the rest leap, however many modifiers they carry
export const yellowMods = n => {
  const o = modSet(Math.min(n, 3), ['blinking']);
  if (R() < Math.min(.5, n / 4)) {
    if (n < 4) {
      o.pop();
    }
    o.unshift('blinking');
  }
  return o;
};

export const modSet = (n, not = []) => {
  const k = Object.keys(MODS).filter(q => !not.includes(q)), o = [];
  while (o.length < n) {
    o.push(k.splice(R() * k.length | 0, 1)[0]);
  }
  return o;
};
