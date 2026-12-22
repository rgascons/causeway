// Small helpers used everywhere.

export const $ = s => document.querySelector(s), R = Math.random, TAU = Math.PI * 2;
export const rr = (a, b) => a + R() * (b - a), pick = a => a[R() * a.length | 0], clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const hyp = Math.hypot, K = .7071, K2 = .35355;
export const cv = $('#c'), cx = cv.getContext('2d');
