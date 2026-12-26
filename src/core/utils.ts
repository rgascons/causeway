/** Small maths and random helpers used everywhere. */

/** A full turn, in radians. */
export const TAU = Math.PI * 2;

/** How the isometric view squashes the ground: horizontal and vertical scale on screen. */
export const ISO_SCALE_X = 0.7071;
export const ISO_SCALE_Y = 0.35355;

/** The length of a vector. */
export const hypot = Math.hypot;

/** A number from 0 up to 1. Looks up Math.random on every call, so tests can replace it. */
export function random() {
  return Math.random();
}

/** A random number from `min` up to `max`. */
export function randomBetween(min: number, max: number) {
  return min + random() * (max - min);
}

/** A random entry of a list, which stays as it is. */
export function pickRandom<T>(items: readonly T[]): T {
  return items[Math.floor(random() * items.length)];
}

/** Removes a random entry from the list and returns it. */
export function takeRandom<T>(items: T[]): T {
  return items.splice(Math.floor(random() * items.length), 1)[0];
}

/** The number closest to `value` that is within the limits. */
export function clamp(value: number, min: number, max: number) {
  if (value < min) {
    return min;
  }
  return value > max ? max : value;
}

/** The mean of some numbers, or 0 if there are none. */
export function average(values: readonly number[]) {
  return values.length > 0 ? values.reduce((total, value) => total + value, 0) / values.length : 0;
}

/** The signed angle from the second direction to the first, between -PI and PI. */
export function angleDifference(first: number, second: number) {
  return Math.atan2(Math.sin(first - second), Math.cos(first - second));
}

/** Object.keys, but keeping the exact type of the keys. */
export function keysOf<T extends object>(object: T) {
  return Object.keys(object) as (keyof T & string)[];
}

/** Object.entries, but keeping the exact type of the keys. */
export function entriesOf<K extends string, V>(object: Partial<Record<K, V>>) {
  return Object.entries(object) as [K, V][];
}

/** Makes the first letter a capital. */
export function capitalize(text: string) {
  return text[0].toUpperCase() + text.slice(1);
}

/** Seconds as minutes and seconds, such as 4:07. */
export function formatTime(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
}
