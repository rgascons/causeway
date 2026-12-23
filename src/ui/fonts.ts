/** Keeps the page hidden until its fonts have loaded, so that no text changes its look on screen. */

/** Every font the page uses, in the notation of CSS. index.html says where they come from. */
const FONTS = [
  '500 16px "Alegreya Sans"',
  '700 16px "Alegreya Sans"',
  '800 16px "Alegreya Sans"',
  '600 24px "Grenze Gotisch"',
];

/** On a slow connection, the game starts with the browser's own fonts after this long. */
const MAX_WAIT_MILLISECONDS = 1500;

/** Shows the page, which index.html hides at first, once it can be drawn as it should look. */
export async function showPageWithFonts() {
  const loading = Promise.allSettled(FONTS.map((font) => document.fonts.load(font)));
  const timeLimit = new Promise((resolve) => {
    setTimeout(resolve, MAX_WAIT_MILLISECONDS);
  });
  await Promise.race([loading, timeLimit]);
  document.body.classList.remove('is-loading');
}
