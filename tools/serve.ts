/**
 * Runs the game on this computer: npm start, then open http://localhost:8791
 *
 * Two environment variables change the defaults: PORT, and SAVES for the folder to save in.
 */
import path from 'node:path';
import { startServer } from './server.ts';

const DEFAULT_PORT = 8791;
const DEFAULT_SAVES_FOLDER = path.join(import.meta.dirname, '..', 'saves');

const savesFolder = path.resolve(process.env.SAVES || DEFAULT_SAVES_FOLDER);
const { port } = await startServer(Number(process.env.PORT) || DEFAULT_PORT, savesFolder);
console.log(`Causeway: http://localhost:${port}\nSaving to ${savesFolder}`);
