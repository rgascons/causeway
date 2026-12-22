// Draws one frame, from the ground up.
import { cx, hyp, rr, TAU } from '../core.js';
import { TILES } from '../data/tiles.js';
import { drawActors } from './actors.js';
import { drawAir, drawNight } from './air.js';
import { drawGround } from './ground.js';
import { drawLabels } from './labels.js';
import { cam, flat, H, W } from './view.js';
import { stick } from '../input.js';
import { S } from '../state.js';

// red edges when you are badly hurt, and the touch stick
function drawOverlay() {
  const p = S.p;
  if (p.hp < S.m.maxhp * .3 && !S.over) {
    const g = cx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .35, W / 2, H / 2, Math.max(W, H) * .65);
    g.addColorStop(0, '#c0201000');
    g.addColorStop(1, '#c02010aa');
    cx.fillStyle = g;
    cx.fillRect(0, 0, W, H);
  }
  if (stick && stick.t) {
    cx.globalAlpha = .4;
    cx.strokeStyle = '#fff';
    cx.lineWidth = 3;
    cx.beginPath();
    cx.arc(stick.ox, stick.oy, 44, 0, TAU);
    cx.stroke();
    const l = hyp(stick.x - stick.ox, stick.y - stick.oy) || 1, m = Math.min(l, 44);
    cx.fillStyle = '#fff';
    cx.beginPath();
    cx.arc(stick.ox + (stick.x - stick.ox) / l * m, stick.oy + (stick.y - stick.oy) / l * m, 20, 0, TAU);
    cx.fill();
    cx.globalAlpha = 1;
  }
}

export function draw(now) {
  const T = TILES[S.rt.tile];
  flat();
  cx.globalAlpha = 1;
  const bg = cx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, T.w[0]);
  bg.addColorStop(1, T.w[1]);
  cx.fillStyle = bg;
  cx.fillRect(0, 0, W, H);
  const sx = S.shake > 0 && !S.modal ? rr(-S.shake, S.shake) * .6 : 0, ox = cam.x;
  cam.x += sx;
  cx.lineCap = 'round';
  cx.lineJoin = 'round';
  drawGround(now);
  drawActors(now);
  drawAir();
  drawNight();
  drawLabels();
  drawOverlay();
  cam.x = ox;
}
