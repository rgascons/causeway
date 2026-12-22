// Starts the game and runs its loop.
import { $ } from './core.js';
import { TUNE } from './tuning.js';
import { EVO } from './data/evolutions.js';
import { makeItem } from './data/items.js';
import { BOON, CURSE } from './data/routes.js';
import { TILES } from './data/tiles.js';
import { bank, loadBank, setBank, UPS } from './bank.js';
import { dash } from './combat.js';
import { draw } from './draw/draw.js';
import { cam, size } from './draw/view.js';
import { BA, BOSS, startBoss } from './enemies/boss.js';
import { evolve, evoReady } from './evolutions.js';
import { bindInput, readInput } from './input.js';
import { save, setDb } from './log.js';
import { equip } from './loot.js';
import { enter, newRun, practice, sampleBuild } from './run.js';
import { inp, S } from './state.js';
import { step } from './step.js';
import { openShop } from './ui/camp.js';
import { act, armIn } from './ui/dialog.js';
import { hud } from './ui/hud.js';
import { openRoute } from './ui/routes.js';
import { openPause, openStart, openUp } from './ui/screens.js';
import { cellOf, okCell } from './world/paths.js';

let prev = 0, acc = 0, ht = 0;

function visuals(dt) {
  if (!S.modal || S.over) {
    for (const q of S.fx) {
      q.t -= dt;
      if (q.k == 'p') {
        q.x += q.vx * dt;
        q.y += q.vy * dt;
        q.z = Math.max(0, q.z + q.vz * dt);
        q.vz -= 420 * dt;
      }
    }
    S.fx = S.fx.filter(q => q.t > 0);
    for (const n of S.num) {
      n.t -= dt;
    }
    S.num = S.num.filter(n => n.t > 0);
    S.shake = Math.max(0, S.shake - dt * 30);
  }
  if (S.msgT > 0 && (S.msgT -= dt) <= 0) {
    $('#msg').style.opacity = 0;
  }
}

function frame(now) {
  const dt = Math.min(.1, (now - prev) / 1000);
  prev = now;
  readInput();
  acc += dt;
  while (acc >= 1 / 60) {
    step(1 / 60);
    acc -= 1 / 60;
  }
  visuals(dt);
  const f = 1 - Math.exp(-dt * 9);
  cam.x += (S.p.x - cam.x) * f;
  cam.y += (S.p.y - cam.y) * f;
  draw(now);
  if ((ht -= dt) < 0) {
    ht = .1;
    hud();
  }
  requestAnimationFrame(frame);
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden && S && !S.over && S.t > 0) {
    save();
    if (!S.modal) {
      openPause();
    }
  }
});
$('#boss b').textContent = BOSS.n;
bindInput();
size();
newRun();
openStart();
hud();

requestAnimationFrame(t => {
  prev = t;
  frame(t);
});

window.proto = { evoReady, EVO, evolve, dash, BOSS, BA, startBoss, setDb, save, makeItem, equip, enter, practice, sampleBuild, openUp, openRoute, openStart, get bank() { return bank; }, setBank, TILES, CURSE, BOON, UPS, loadBank, openShop, get S() { return S; }, TUNE, inp, step, visuals, act: k => {
    armIn(-1);
    act(k);
  }, newRun, draw, hud, cam, okCell, cellOf };
