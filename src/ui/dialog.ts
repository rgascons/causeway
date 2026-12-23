/**
 * The pop-up box that every menu and choice uses.
 *
 * A dialog is some HTML plus a list of actions, each under the key that chooses it. Buttons name
 * their action in a `data-action` attribute, so a click and a key press do the same thing. The
 * game stands still while a dialog is open.
 *
 * By convention `g` is the main action (Enter), and `p` is what Escape does.
 */
import type { Actions } from '../types/index.ts';
import { getElement } from '../core/dom.ts';
import { state } from '../game/state.ts';
import { clearInput } from '../input.ts';

/** A dialog ignores input this long, so that keys pressed while fighting choose nothing. */
const INPUT_DELAY_MILLISECONDS = 280;

export const dialogElement = getElement('#dialog');

/** When the open dialog starts to react, as given by performance.now(). */
let acceptsInputAt = 0;

/** Makes the open dialog ignore clicks and keys for this long. */
export function acceptInputAfter(milliseconds: number) {
  acceptsInputAt = performance.now() + milliseconds;
}

/** Shows a dialog in place of any other. See the top of this file for how actions work. */
export function openDialog(html: string, actions: Actions) {
  state.dialogActions = actions;
  state.isShopOpen = false;
  state.openScreen = '';
  state.choices = null;
  // line breaks between tags are only there for whoever reads the code, and would show as gaps
  const compactHtml = html.replace(/>\n\s*</g, '><');
  dialogElement.innerHTML = `<div class="dialog-box">${compactHtml}</div>`;
  dialogElement.classList.add('is-open');
  acceptInputAfter(INPUT_DELAY_MILLISECONDS);
  clearInput();
  for (const button of dialogElement.querySelectorAll<HTMLElement>('[data-action]')) {
    button.onclick = () => chooseAction(button.dataset.action!);
  }
}

/** Closes the dialog and does what was chosen. Unknown keys do nothing. */
export function chooseAction(key: string) {
  const action = state.dialogActions?.[key];
  if (!action || performance.now() < acceptsInputAt) {
    return;
  }
  state.dialogActions = null;
  dialogElement.classList.remove('is-open');
  action();
}
