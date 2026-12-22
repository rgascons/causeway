// Paints the floor pattern of a tileset.
import { cx, TAU } from '../core.js';

export function tileOf(T) {
  if (T.pat) return T.pat;
  const q = document.createElement('canvas');
  q.width = q.height = 256;
  const g = q.getContext('2d');
  g.fillStyle = T.g;
  g.fillRect(0, 0, 256, 256);
  if (T.f == 'slab' || T.f == 'check') {
    for (let j = 0; j < 4; j++) {
      for (let i = 0; i < 4; i++) {
        g.fillStyle = T.f == 'check' ? T.t[(i + j) % 2 + (i * j % 3 == 2 ? 2 : 0)] : T.t[(i * 2 + j * 3) % 5];
        g.fillRect(i * 64 + 2, j * 64 + 2, 60, 60);
        g.fillStyle = '#00000012';
        g.fillRect(i * 64 + 2, j * 64 + 52, 60, 10);
      }
    }
  }
  if (T.f == 'plate') {
    for (let j = 0; j < 2; j++) {
      for (let i = 0; i < 4; i++) {
        const x = i * 64, y = (j * 128 + (i % 2) * 64) % 256;
        for (const v of [y, y - 256]) {
          g.fillStyle = T.t[(i + j * 2) % 4];
          g.fillRect(x + 3, v + 3, 58, 122);
          g.fillStyle = '#ffffff18';
          g.fillRect(x + 3, v + 3, 58, 5);
          g.fillStyle = '#2f333a';
          for (const [a, b] of [[10, 12], [50, 12], [10, 112], [50, 112]]) {
            g.fillRect(x + a, v + b, 5, 5);
          }
        }
      }
    }
  }
  if (T.f == 'hex') {
    for (let j = -1; j < 5; j++) {
      for (let i = -1; i < 5; i++) {
        const x = i * 64 + (j & 1) * 32, y = j * 64, w = 30, k = ((i + 4) % 4 * 3 + (j + 4) % 4 * 2) % 4;
        g.fillStyle = T.t[k];
        g.beginPath();
        [[0, -40], [w, -20], [w, 20], [0, 40], [-w, 20], [-w, -20]].forEach((p, n) => g[n ? 'lineTo' : 'moveTo'](x + p[0], y + p[1]));
        g.closePath();
        g.fill();
      }
    }
  }
  if (T.f == 'leaf') {
    let z = 7;
    const n = () => (z = z * 16807 % 2147483647) / 2147483647;
    const dot = (x, y, a, b, r, c) => {
      g.fillStyle = c;
      for (const u of [-256, 0, 256]) {
        for (const v of [-256, 0, 256]) {
          g.beginPath();
          g.ellipse(x + u, y + v, a, b, r, 0, TAU);
          g.fill();
        }
      }
    };
    for (let i = 0; i < 16; i++) {
      dot(n() * 256, n() * 256, 20 + n() * 22, 14 + n() * 16, n() * 3, i % 2 ? '#64723f' : '#7b8952');
    }
    for (let i = 0; i < 46; i++) {
      dot(n() * 256, n() * 256, 6, 3, n() * 3, ['#a5533a', '#b8703f', '#8a4632', '#c08a4a'][i % 4]);
    }
  }
  try {
    T.url = q.toDataURL?.();
  } catch { }
  return T.pat = cx.createPattern(q, 'repeat');
}
