/** Sound effects. All of them are made in the browser from plain tones, so there are no files. */

let audioContext: AudioContext | null = null;
let isMuted = false;
/** When each sound was last played, on the audio clock. */
const lastPlayedAt = new Map<string, number>();

/**
 * Plays a tone that slides from one frequency to another as it fades out.
 *
 * Sounds with the same `key` are kept at least `minInterval` seconds apart, because dozens of
 * hits can land in the same moment.
 */
export function playTone(
  frequency: number,
  seconds: number,
  waveform: OscillatorType,
  volume: number,
  endFrequency = frequency,
  key = `${waveform}${frequency}`,
  minInterval = 0.05,
) {
  if (!audioContext || isMuted) {
    return;
  }
  const now = audioContext.currentTime;
  if (now - (lastPlayedAt.get(key) ?? -Infinity) < minInterval) {
    return;
  }
  lastPlayedAt.set(key, now);
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  oscillator.type = waveform;
  oscillator.frequency.setValueAtTime(frequency, now);
  oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, endFrequency), now + seconds);
  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
  oscillator.connect(gain).connect(audioContext.destination);
  oscillator.start(now);
  oscillator.stop(now + seconds);
}

/** Plays tones one after another. */
function playMelody(
  frequencies: number[],
  secondsBetween: number,
  secondsEach: number,
  waveform: OscillatorType,
  volume: number,
) {
  frequencies.forEach((frequency, index) => {
    setTimeout(
      () => playTone(frequency, secondsEach, waveform, volume),
      index * secondsBetween * 1000,
    );
  });
}

/** Every sound the game makes. */
export const sounds = {
  hit: () => playTone(190, 0.05, 'triangle', 0.05, 110, 'hit', 0.07),
  hurt: () => playTone(130, 0.2, 'sawtooth', 0.09, 60, 'hurt', 0.1),
  dash: () => playTone(500, 0.14, 'triangle', 0.07, 160, 'dash'),

  gem: (pitch = 1) => playTone(720 * pitch, 0.05, 'sine', 0.025, 900 * pitch, 'gem', 0.06),
  gold: () => playTone(1100, 0.09, 'square', 0.025, 1500, 'gold', 0.06),
  item: () => playMelody([660, 990], 0.09, 0.18, 'sine', 0.09),
  level: () => playMelody([523, 659, 784], 0.08, 0.2, 'triangle', 0.08),
  evolve: () => playMelody([392, 523, 659, 1047], 0.11, 0.5, 'triangle', 0.09),
  secondWind: () => playMelody([147, 220, 294, 440, 587, 880], 0.12, 0.7, 'triangle', 0.12),

  // elite packs, by their kind
  blue: () => playMelody([330, 415], 0.13, 0.35, 'sawtooth', 0.05),
  yellow: () => playMelody([220, 277, 196], 0.15, 0.45, 'sawtooth', 0.06),

  // the powers of act 2
  keg: () => playTone(120, 0.3, 'sawtooth', 0.07, 40, 'keg', 0.07),
  throwPickaxe: () => playTone(420, 0.1, 'triangle', 0.035, 700, 'pickaxe', 0.12),
  rods: () => playTone(1250, 0.1, 'sawtooth', 0.02, 500, 'rods', 0.25),

  // the last train
  whistle: () => {
    playTone(620, 0.7, 'triangle', 0.06, 590, 'whistle', 0.3);
    playTone(780, 0.7, 'triangle', 0.05, 740, 'whistle overtone', 0.3);
  },
  magnet: () => playTone(110, 1.5, 'triangle', 0.09, 660, 'magnet', 0.5),
  cannon: () => playTone(75, 0.5, 'sawtooth', 0.11, 30, 'cannon', 0.3),
  brakes: () => playTone(1700, 1.1, 'sawtooth', 0.018, 900, 'brakes', 0.5),

  gate: () => playTone(70, 0.7, 'sawtooth', 0.1, 140),
  /** The boss's bell: a deep tone with a high one ringing along. */
  toll: () => {
    playTone(98, 1.5, 'triangle', 0.16, 94, 'toll', 0.3);
    playTone(247, 1, 'sine', 0.06, 240, 'toll overtone', 0.3);
  },

  crouch: () => playTone(240, 0.12, 'square', 0.025, 330, 'crouch', 0.15),
  slam: () => playTone(85, 0.28, 'sawtooth', 0.09, 35, 'slam', 0.1),
  cast: () => playTone(420, 0.5, 'sine', 0.04, 840, 'cast', 0.2),
  orb: () => playTone(700, 0.16, 'triangle', 0.05, 300, 'orb', 0.05),

  // the monsters of the mines
  dig: () => playTone(70, 0.3, 'sawtooth', 0.04, 45, 'dig', 0.2),
  burst: () => playTone(60, 0.25, 'sawtooth', 0.08, 150, 'burst', 0.1),
  clank: () => playTone(900, 0.07, 'square', 0.03, 620, 'clank', 0.08),
  shieldBreak: () => playMelody([880, 520, 300], 0.05, 0.16, 'square', 0.05),
  throwHook: () => playTone(520, 0.28, 'square', 0.035, 210, 'hook', 0.1),
  fuse: () => playTone(1800, 0.6, 'sawtooth', 0.02, 2600, 'fuse', 0.2),
  blast: () => playTone(95, 0.45, 'sawtooth', 0.13, 28, 'blast', 0.08),

  burning: () => playTone(90, 0.3, 'sawtooth', 0.035, 45, 'burning', 0.8),
  freezing: () => playTone(1500, 0.5, 'sine', 0.05, 2300, 'freezing', 0.4),
  blinking: () => playTone(300, 0.3, 'square', 0.04, 1300, 'blinking', 0.3),
  leeching: () => playTone(110, 0.35, 'square', 0.06, 220, 'leeching', 0.3),
};

/** Turns all sound off or on again. */
export function toggleMute() {
  isMuted = !isMuted;
}

/** Browsers only allow sound after the player has pressed something, so this is called then. */
export function wakeAudio() {
  if (audioContext?.state === 'suspended') {
    void audioContext.resume();
  }
  if (!audioContext) {
    try {
      audioContext = new AudioContext();
    } catch {
      // the game is fine without sound
    }
  }
}
