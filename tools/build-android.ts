/**
 * Makes android/causeway-<version>.apk: the game as an app for Android phones.
 *
 * Needs Java 17 or newer and the Android SDK, whose folder is in ANDROID_HOME. The app is the same
 * page as the website in dist/, except that its fonts are inside too, so it works offline.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const projectFolder = path.resolve(import.meta.dirname, '..');
const websiteFolder = path.join(projectFolder, 'dist');
const androidFolder = path.join(projectFolder, 'android');
const gameFolder = path.join(androidFolder, 'app/src/main/assets/game');
const keystore = path.join(androidFolder, 'causeway.keystore');

/** The fonts that index.html gets from Google, by their package, and the weights it uses. */
const FONTS = [
  { family: 'Alegreya Sans', packageName: 'alegreya-sans', weights: [500, 700, 800] },
  { family: 'Grenze Gotisch', packageName: 'grenze-gotisch', weights: [600] },
];
/** The tags in index.html that load them. */
const FONT_LINKS = /<link\s[^>]*https:\/\/fonts\.[^>]*>\s*/g;

function run(command: string, args: string[]) {
  execFileSync(command, args, {
    cwd: androidFolder,
    stdio: 'inherit',
    // Windows only starts .bat files through its shell
    shell: command.endsWith('.bat'),
  });
}

/** Copies the fonts and their licenses into the app, and returns the CSS that loads them. */
function copyFonts() {
  const fontFolder = path.join(gameFolder, 'fonts');
  fs.mkdirSync(fontFolder);
  const rules: string[] = [];
  for (const { family, packageName, weights } of FONTS) {
    const packageFolder = path.join(projectFolder, 'node_modules/@fontsource', packageName);
    fs.copyFileSync(
      path.join(packageFolder, 'LICENSE'),
      path.join(fontFolder, `${packageName}-license.txt`),
    );
    for (const weight of weights) {
      const file = `${packageName}-latin-${weight}-normal.woff2`;
      fs.copyFileSync(path.join(packageFolder, 'files', file), path.join(fontFolder, file));
      rules.push(
        `@font-face { font-family: '${family}'; font-weight: ${weight}; src: url('${file}'); }`,
      );
    }
  }
  return `${rules.join('\n')}\n`;
}

/** Puts the website into the app, with its own fonts in place of the ones from Google. */
function copyGame() {
  fs.rmSync(gameFolder, { recursive: true, force: true });
  fs.cpSync(websiteFolder, gameFolder, { recursive: true });
  fs.writeFileSync(path.join(gameFolder, 'fonts/fonts.css'), copyFonts());

  const page = path.join(gameFolder, 'index.html');
  const html = fs
    .readFileSync(page, 'utf8')
    .replace(FONT_LINKS, '')
    .replace('<link rel="stylesheet"', '<link rel="stylesheet" href="fonts/fonts.css" />\n    $&');
  if (html.includes('https://') || !html.includes('fonts/fonts.css')) {
    throw new Error('index.html changed, and tools/build-android.ts could not replace its fonts');
  }
  fs.writeFileSync(page, html);
}

/** Makes the key that signs the app, once. Phones only accept updates signed with the same one. */
function ensureKeystore() {
  if (fs.existsSync(keystore)) {
    return;
  }
  run('keytool', [
    ...['-genkeypair', '-keystore', keystore, '-storetype', 'PKCS12'],
    ...['-storepass', 'causeway', '-alias', 'causeway', '-dname', 'CN=Causeway'],
    ...['-keyalg', 'RSA', '-keysize', '4096', '-validity', '36500'],
  ]);
  console.log(`Made ${keystore}. Keep a copy: updates to the app need it.`);
}

await import('./build.ts');
copyGame();
ensureKeystore();
const gradle = process.platform === 'win32' ? 'gradlew.bat' : 'gradlew';
run(path.join(androidFolder, gradle), ['assembleRelease']);

const packageText = fs.readFileSync(path.join(projectFolder, 'package.json'), 'utf8');
const { version } = JSON.parse(packageText) as { version: string };
const apk = path.join(androidFolder, `causeway-${version}.apk`);
fs.copyFileSync(path.join(androidFolder, 'app/build/outputs/apk/release/app-release.apk'), apk);
console.log(`Built ${apk}`);
