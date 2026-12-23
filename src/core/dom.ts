/** The page: looking up elements, and the canvas the game is drawn on. */

/** Finds an element that index.html is known to contain. */
export function getElement(selector: string) {
  return document.querySelector(selector) as HTMLElement;
}

/** The canvas the whole game is drawn on. */
export const canvas = getElement('#game-canvas') as HTMLCanvasElement;
export const context = canvas.getContext('2d')!;
