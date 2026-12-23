/** Makes dist/: the game as plain JavaScript, ready for any web host. Stops on type errors. */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const projectFolder = path.resolve(import.meta.dirname, '..');
const outputFolder = path.join(projectFolder, 'dist');
const compiler = path.join(projectFolder, 'node_modules/typescript/bin/tsc');

fs.rmSync(outputFolder, { recursive: true, force: true });
execFileSync(process.execPath, [compiler, '-p', path.join(projectFolder, 'tsconfig.build.json')], {
  stdio: 'inherit',
});
for (const name of ['index.html', 'css']) {
  fs.cpSync(path.join(projectFolder, name), path.join(outputFolder, name), { recursive: true });
}
console.log('Built dist/');
