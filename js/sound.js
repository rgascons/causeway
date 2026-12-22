// Sound effects, made in the browser.

let ac = null, muted = false;
const last = {};

export function tone(f, len = .1, type = 'square', vol = .05, to = f, key = type + f, gap = .05) {
  if (!ac || muted) return;
  const t = ac.currentTime;
  if (t - (last[key] || -9) < gap) return;
  last[key] = t;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + len);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(.0001, t + len);
  o.connect(g).connect(ac.destination);
  o.start(t);
  o.stop(t + len);
}

export const snd = {
  hit: () => tone(190, .05, 'triangle', .05, 110, 'hit', .07), hurt: () => tone(130, .2, 'sawtooth', .09, 60, 'hurt', .1),
  gem: () => tone(720, .05, 'sine', .025, 900, 'gem', .06), gold: () => tone(1100, .09, 'square', .025, 1500, 'gold', .06),
  level: () => [523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, .2, 'triangle', .08), i * 80)),
  blue: () => [330, 415].forEach((f, i) => setTimeout(() => tone(f, .35, 'sawtooth', .05), i * 130)),
  yellow: () => [220, 277, 196].forEach((f, i) => setTimeout(() => tone(f, .45, 'sawtooth', .06), i * 150)),
  toll: () => {
    tone(98, 1.5, 'triangle', .16, 94, 'toll', .3);
    tone(247, 1, 'sine', .06, 240, 'toll2', .3);
  },
  evolve: () => [392, 523, 659, 1047].forEach((f, i) => setTimeout(() => tone(f, .5, 'triangle', .09), i * 110)),
  gate: () => tone(70, .7, 'sawtooth', .1, 140), item: () => [660, 990].forEach((f, i) => setTimeout(() => tone(f, .18, 'sine', .09), i * 90)),
  cast: () => tone(420, .5, 'sine', .04, 840, 'cast', .2), orb: () => tone(700, .16, 'triangle', .05, 300, 'orb', .05),
  dash: () => tone(500, .14, 'triangle', .07, 160, 'dash'), crouch: () => tone(240, .12, 'square', .025, 330, 'crouch', .15), slam: () => tone(85, .28, 'sawtooth', .09, 35, 'slam', .1),
  burning: () => tone(90, .3, 'sawtooth', .035, 45, 'burn', .8), freezing: () => tone(1500, .5, 'sine', .05, 2300, 'frz', .4),
  blinking: () => tone(300, .3, 'square', .04, 1300, 'blk', .3), leeching: () => tone(110, .35, 'square', .06, 220, 'lch', .3)
};
export const toggleMute = () => { muted = !muted; };

export const wake = () => {
  if (!ac) {
    try {
      ac = new AudioContext();
    } catch { }
  } else if (ac.state == 'suspended') {
    ac.resume();
  }
};
