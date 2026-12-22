// The pop-up box every screen uses.
import { $ } from '../core.js';
import { clearInput } from '../input.js';
import { S } from '../state.js';

export const modal = $('#modal');
let armed = 0;
export const armIn = ms => { armed = performance.now() + ms; };

export function show(html, acts) {
  S.modal = acts;
  S.shop = false;
  S.screen = '';
  modal.innerHTML = '<div class="box">' + html + '</div>';
  modal.classList.add('on');
  armIn(280);
  clearInput();
  modal.querySelectorAll('[data-a]').forEach(b => b.onclick = () => act(b.dataset.a));
}

export function act(k) {
  if (!S.modal || !S.modal[k] || performance.now() < armed) return;
  const f = S.modal[k];
  S.modal = null;
  modal.classList.remove('on');
  f();
}
