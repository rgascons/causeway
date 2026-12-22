// Camera, canvas size, and turning map positions into screen positions.
import { clamp, cv, cx, K, K2 } from '../core.js';

export let W = 1, H = 1, D = 1, Z = 1;
export const cam = { x: 0, y: 0 };

export function size() {
  D = Math.min(devicePixelRatio || 1, 2);
  W = innerWidth || 1;
  H = innerHeight || 1;
  cv.width = W * D;
  cv.height = H * D;
  Z = clamp(Math.min(W / 860, H / 560), .62, 1.5);
}
addEventListener('resize', size);
export const scr = (x, y, z = 0) => [((x - cam.x) - (y - cam.y)) * K * Z + W / 2, ((x - cam.x) + (y - cam.y)) * K2 * Z + H / 2 - z * Z];

export const ground = (dy = 0) => cx.setTransform(D * Z * K, D * Z * K2, -D * Z * K, D * Z * K2, D * (W / 2 - (cam.x - cam.y) * K * Z), D * (H / 2 - (cam.x + cam.y) * K2 * Z + dy * Z));
export const flat = () => cx.setTransform(D, 0, 0, D, 0, 0);
