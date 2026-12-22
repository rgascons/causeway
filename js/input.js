// Keyboard, mouse and touch.
import { $, cv, hyp } from './core.js';
import { toggleMute, wake } from './sound.js';
import { dash } from './combat.js';
import { scr } from './draw/view.js';
import { inp, S } from './state.js';
import { act, modal } from './ui/dialog.js';
import { openPause } from './ui/screens.js';

const held = new Set(), DIR = { w: [0, -1], arrowup: [0, -1], s: [0, 1], arrowdown: [0, 1], a: [-1, 0], arrowleft: [-1, 0], d: [1, 0], arrowright: [1, 0] };
export let stick = null;

export const clearInput = () => {
  held.clear();
  stick = null;
  inp.x = inp.y = 0;
};

export function bindInput() {
  $('#dodge').addEventListener('pointerdown', e => {
    e.preventDefault();
    wake();
    readInput();
    dash();
  });

  $('#pause').onclick = e => {
    e.currentTarget.blur();
    if (!S.modal && !S.over) {
      openPause();
    }
  };

  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    wake();
    const k = e.key.toLowerCase();
    if (DIR[k]) {
      held.add(k);
      e.preventDefault();
    }
    if (k == ' ' && !S.modal) {
      e.preventDefault();
      if (!e.repeat) {
        readInput();
        dash();
      }
      return;
    }
    if (e.repeat) return;
    if (k == 'm') {
      toggleMute();
    } else if (S.modal) {
      if ((k == 'enter' || k == ' ') && !modal.contains(document.activeElement)) {
        e.preventDefault();
        act(S.modal.g ? 'g' : '');
      } else {
        act(k == 'escape' ? 'p' : k);
      }
    } else if ((k == 'p' || k == 'escape') && !S.over) {
      openPause();
    }
  });
  addEventListener('keyup', e => held.delete(e.key.toLowerCase()));

  addEventListener('blur', () => {
    held.clear();
    stick = null;
  });

  cv.addEventListener('pointerdown', e => {
    wake();
    cv.setPointerCapture(e.pointerId);
    stick = { id: e.pointerId, t: e.pointerType != 'mouse', ox: e.clientX, oy: e.clientY, x: e.clientX, y: e.clientY };
  });

  cv.addEventListener('pointermove', e => {
    if (stick && stick.id == e.pointerId) {
      stick.x = e.clientX;
      stick.y = e.clientY;
    }
  });

  for (const n of ['pointerup', 'pointercancel']) {
    cv.addEventListener(n, () => stick = null);
  }
  modal.addEventListener('pointerdown', wake);
}

export function readInput() {
  let x = 0, y = 0;
  for (const k of held) {
    x += DIR[k]?.[0] || 0;
    y += DIR[k]?.[1] || 0;
  }
  if (!x && !y && stick) {
    let ox = stick.ox, oy = stick.oy;
    if (!stick.t) {
      [ox, oy] = scr(S.p.x, S.p.y);
    }
    x = stick.x - ox;
    y = stick.y - oy;
    if (hyp(x, y) < 10) {
      x = y = 0;
    }
  }
  inp.x = x;
  inp.y = y;
}
