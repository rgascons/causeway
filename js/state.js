// S holds the whole current run. Everything reads it; only newRun replaces it.
import { TUNE } from './tuning.js';
import { mapOf } from './data/routes.js';

export const on = k => S.rt.curse === k || S.rt.boon === k;

export let S = null;
export const setState = s => { S = s; };

export const off = () => mapOf(S.stage), dep = () => S.best + off(), harm = () => TUNE.harm(dep()), th = p => TUNE.threat(p) * (on('tough') ? 1.3 : 1);
export const threat = () => th(dep());

export const inp = { x: 0, y: 0 };
