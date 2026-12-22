// Characters and scenery, built from simple prisms.
import { clamp, cx, TAU } from '../core.js';
import { H, scr, W, Z } from './view.js';

// sprites: chunky prisms, light from the upper left
const SP = {};

function shade(h, f) {
  const n = parseInt(h.slice(1), 16);
  const c = [n >> 16, n >> 8 & 255, n & 255].map(v => clamp(f > 0 ? v + (255 - v) * f : v * (1 + f), 0, 255) | 0);
  return '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
}

export function prism(g, x, y, w, h, c, tp = 1) {
  const t = w * tp;
  const f = (p, s) => {
    g.beginPath();
    p.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](x + q[0], y + q[1]));
    g.closePath();
    g.fillStyle = s;
    g.fill();
  };
  f([[-w, 0], [0, w / 2], [0, t / 2 - h], [-t, -h]], c);
  f([[w, 0], [0, w / 2], [0, t / 2 - h], [t, -h]], shade(c, -.32));
  f([[-t, -h], [0, t / 2 - h], [t, -h], [0, -t / 2 - h]], shade(c, .28));
}

const SHAPES = {
  grunt(g, c) {
    prism(g, 0, 0, 14, 20, c, .8);
    prism(g, 0, -21, 10, 11, shade(c, .12), .9);
    eyes(g, -3, -24, 2.3);
  },
  runner(g, c) {
    prism(g, 0, 0, 12, 9, c, .9);
    prism(g, -7, -8, 4, 14, shade(c, .1), .1);
    prism(g, 7, -8, 4, 14, shade(c, .1), .1);
    prism(g, 0, -7, 8, 8, c, .7);
    eyes(g, -3, -9, 2);
  },
  brute(g, c) {
    prism(g, 0, 0, 24, 30, c, .95);
    prism(g, -25, -12, 8, 18, shade(c, -.1), 1);
    prism(g, 25, -12, 8, 18, shade(c, -.1), 1);
    prism(g, 0, -31, 12, 12, shade(c, .12), .9);
    prism(g, -11, -39, 4, 16, '#e8dcc4', .1);
    prism(g, 11, -39, 4, 16, '#e8dcc4', .1);
    eyes(g, -4, -34, 2.8);
  },
  acolyte(g, c) {
    prism(g, 0, 0, 11, 34, c, .5);
    prism(g, 0, -32, 7, 12, shade(c, .15), .6);
    eyes(g, -2, -38, 1.8);
    g.strokeStyle = '#3b2a22';
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(-14, 0);
    g.lineTo(-14, -44);
    g.stroke();
    g.fillStyle = '#ff7ad9';
    g.beginPath();
    g.arc(-14, -47, 4.5, 0, TAU);
    g.fill();
  },
  // a hooded giant, bent under the great bell on his back
  boss(g, c) {
    prism(g, 0, 0, 25, 40, c, .95);
    prism(g, -27, -8, 8, 34, shade(c, -.12), 1.1);
    prism(g, 0, -41, 30, 20, shade(c, .08), .8);
    g.save();
    g.translate(17, -44);
    g.rotate(.16);
    g.fillStyle = '#7a5a1e';
    g.beginPath();
    g.moveTo(-31, 8);
    g.quadraticCurveTo(-19, -8, -20, -34);
    g.quadraticCurveTo(0, -66, 20, -34);
    g.quadraticCurveTo(19, -8, 31, 8);
    g.closePath();
    g.fill();
    g.fillStyle = '#c4933a';
    g.beginPath();
    g.moveTo(-29, 6);
    g.quadraticCurveTo(-18, -9, -18, -34);
    g.quadraticCurveTo(-4, -60, 4, -50);
    g.quadraticCurveTo(-4, -20, 2, 6);
    g.closePath();
    g.fill();
    g.fillStyle = '#e9c26a';
    g.fillRect(-31, 4, 62, 6);
    g.strokeStyle = '#4f8f80';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(8, -40);
    g.lineTo(3, -28);
    g.lineTo(11, -18);
    g.lineTo(7, -6);
    g.stroke();
    g.restore();
    prism(g, -13, -50, 14, 20, shade(c, -.25), .55);
    g.fillStyle = '#081716';
    g.beginPath();
    g.ellipse(-15, -55, 8, 9, 0, 0, TAU);
    g.fill();
    g.fillStyle = '#ff9a4a';
    g.fillRect(-20, -57, 4, 5);
    g.fillRect(-13, -56, 4, 5);
    g.strokeStyle = '#d8c9a0';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(-28, -40);
    g.lineTo(26, -58);
    g.stroke();
  },
  hero(g) {
    prism(g, 0, 0, 13, 26, '#ff6b4a', .6);
    prism(g, 0, -24, 9, 13, '#f3ead8', .75);
    g.fillStyle = '#2a1410';
    g.beginPath();
    g.ellipse(-1, -27, 5, 5, 0, 0, TAU);
    g.fill();
    g.fillStyle = '#ffe9b0';
    g.fillRect(-4, -29, 2.4, 3.4);
    g.fillRect(1, -28, 2.4, 3.4);
    g.fillStyle = '#5b3a22';
    g.fillRect(14, -40, 2.5, 40);
    prism(g, 15, -38, 4.5, 9, '#ffd98a', .8);
  },
  column(g) {
    prism(g, 0, 2, 28, 10, '#c9c7b4');
    prism(g, 0, -8, 19, 64, '#d9d6c3', .94);
    prism(g, 3, -70, 17, 9, '#c2bfab', .7);
  },
  grave(g) {
    prism(g, 0, 2, 24, 7, '#7f8a7c');
    prism(g, 0, -5, 15, 34, '#aeb5a4', .9);
    g.fillStyle = '#5e6a5f';
    g.fillRect(-9, -28, 3, 14);
    g.fillRect(-12, -24, 9, 3);
  },
  crystal(g) {
    prism(g, -11, 3, 11, 26, '#e3a9bd', .15);
    prism(g, 12, 4, 9, 18, '#d695b4', .15);
    prism(g, 0, 0, 14, 52, '#f3cfd8', .18);
  },
  crucible(g) {
    prism(g, 0, 3, 25, 8, '#3a3d45');
    prism(g, 0, -5, 21, 26, '#565b66', 1.1);
    g.fillStyle = '#ff8a2e';
    g.beginPath();
    g.ellipse(0, -31, 18, 9, 0, 0, TAU);
    g.fill();
    g.fillStyle = '#ffd98a';
    g.beginPath();
    g.ellipse(-3, -32, 10, 4.5, 0, 0, TAU);
    g.fill();
  },
  chimney(g) {
    prism(g, 0, 8, 26, 30, '#4a4048');
    prism(g, 0, -22, 17, 74, '#5c4d52', .85);
    prism(g, 0, -94, 18, 8, '#7a5a50');
    g.fillStyle = '#ff9a3e';
    g.beginPath();
    g.ellipse(0, -102, 11, 5.5, 0, 0, TAU);
    g.fill();
  },
  stump(g) {
    prism(g, 0, 3, 23, 7, '#5a4530');
    prism(g, 0, -3, 16, 20, '#7d5d3e', .9);
    prism(g, 0, -23, 13, 2, '#c9a472', 1);
  },
  redtree(g) {
    prism(g, 0, 2, 8, 44, '#4a3626', .7);
    prism(g, -20, -36, 24, 26, '#96392a', .7);
    prism(g, 20, -40, 24, 26, '#a8452f', .7);
    prism(g, 0, -52, 28, 34, '#c25a36', .6);
  },
  fire(g) {
    prism(g, 0, 2, 24, 6, '#5b5346');
    g.fillStyle = '#ff6b4a';
    g.beginPath();
    g.moveTo(-14, -4);
    g.quadraticCurveTo(-16, -24, 0, -46);
    g.quadraticCurveTo(16, -24, 14, -4);
    g.fill();
    g.fillStyle = '#ffd98a';
    g.beginPath();
    g.moveTo(-7, -4);
    g.quadraticCurveTo(-8, -16, 0, -28);
    g.quadraticCurveTo(8, -16, 7, -4);
    g.fill();
  },
  log(g) {
    prism(g, 0, 0, 24, 13, '#7a5334', .95);
    prism(g, 0, -13, 18, 3, '#a9794f', .9);
  },
  stall(g) {
    prism(g, 0, 4, 40, 26, '#7a5334');
    prism(g, -36, -4, 3, 72, '#5b3a22');
    prism(g, 36, -4, 3, 72, '#5b3a22');
    prism(g, 0, -26, 11, 22, '#3d6a63', .7);
    prism(g, 0, -47, 8, 11, '#e8c9a0', .9);
    eyes(g, -2, -52, 1.8);
    prism(g, 0, -72, 50, 13, '#c8442e', .72);
    prism(g, 0, -85, 34, 8, '#f3ead8', .4);
  },
  tree(g) {
    g.strokeStyle = '#23201f';
    g.lineCap = 'round';
    const b = (x, y, a, l, w) => {
      const X = x + Math.cos(a) * l, Y = y + Math.sin(a) * l;
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo((x + X) / 2 + w, (y + Y) / 2, X, Y);
      g.stroke();
      if (w > 2) {
        b(X, Y, a - .55, l * .68, w * .6);
        b(X, Y, a + .45, l * .72, w * .6);
      }
    };
    b(0, 0, -1.65, 46, 11);
  },
  arch(g, c) {
    prism(g, -34, 17, 14, 84, c, .95);
    prism(g, 34, -17, 14, 96, c, .95);
    g.strokeStyle = shade(c, .1);
    g.lineWidth = 17;
    g.beginPath();
    g.moveTo(-34, -64);
    g.quadraticCurveTo(-26, -122, -2, -124);
    g.stroke();
  }
};

function eyes(g, x, y, r) {
  g.fillStyle = '#fff3c4';
  g.fillRect(x - r * 1.6, y, r * 1.4, r * 1.5);
  g.fillRect(x + r * 1.6, y + r * .3, r * 1.4, r * 1.5);
}

export function sprite(k, c = '#884450', white, crown) {
  const id = k + c + (white ? 1 : 0) + (crown || '');
  if (SP[id]) return SP[id];
  const s = 3, q = document.createElement('canvas');
  q.width = 130 * s;
  q.height = 180 * s;
  const g = q.getContext('2d');
  g.setTransform(s, 0, 0, s, 65 * s, 145 * s);
  SHAPES[k](g, c);
  if (crown) {
    const y = k == 'acolyte' ? -46 : k == 'brute' ? -44 : k == 'grunt' ? -32 : -17;
    for (const x of [-7, 0, 7]) {
      prism(g, x, y + (x ? 0 : 3), 3, 10, '#fff6d8', .1);
    }
  }
  if (white) {
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = '#fff';
    g.fillRect(-100, -200, 300, 300);
  }
  return SP[id] = q;
}

export function put(q, x, y, z, s = 1, flip, sy = 1) {
  const [a, b] = scr(x, y, z), big = Math.max(1, s);
  if (a < -130 * big || a > W + 130 * big || b < -40 * big || b > H + 170 * big) return;
  const w = 130 * s * Z * (2 - sy), h = 180 * s * Z * sy;
  if (flip) {
    cx.save();
    cx.translate(a, 0);
    cx.scale(-1, 1);
    cx.drawImage(q, -w / 2, b - h * 145 / 180, w, h);
    cx.restore();
  } else {
    cx.drawImage(q, a - w / 2, b - h * 145 / 180, w, h);
  }
}

export const disc = (x, y, r, f, s, w = 3) => {
  cx.beginPath();
  cx.arc(x, y, r, 0, TAU);
  if (f) {
    cx.fillStyle = f;
    cx.fill();
  }
  if (s) {
    cx.strokeStyle = s;
    cx.lineWidth = w;
    cx.stroke();
  }
};
export const COL = { boss: '#2f6f6a', acolyte: '#6a4a8c', grunt: '#8c4452', runner: '#a85a48', brute: '#6d3a58' };

export function bellPath(g, c, l) {
  g.fillStyle = c;
  g.beginPath();
  g.moveTo(-15, 0);
  g.quadraticCurveTo(-9, -8, -9, -17);
  g.quadraticCurveTo(0, -30, 9, -17);
  g.quadraticCurveTo(9, -8, 15, 0);
  g.closePath();
  g.fill();
  g.fillStyle = l;
  g.fillRect(-15, -3, 30, 4);
}
