/**
 * The local web server. It serves the game, turning TypeScript into JavaScript on the way, and
 * keeps gold, upgrades and run logs as files.
 *
 *   GET /, /css/*.css, /js/**.js      the page; nothing else of the project is served
 *   GET /saves/<folder>/<name>        a saved document as JSON, or null if there is none
 *   PUT /saves/<folder>/<name>        saves a document
 */
import fs from 'node:fs';
import http, { type IncomingMessage, type ServerResponse } from 'node:http';
import { stripTypeScriptTypes } from 'node:module';
import type { AddressInfo } from 'node:net';
import path from 'node:path';

const PROJECT_FOLDER = path.resolve(import.meta.dirname, '..');
/** Longest document that can be saved, in characters. The log of a long run has about 60,000. */
const MAX_SAVE_LENGTH = 2_000_000;

const SAVE_PATTERN = /^\/saves\/(runs|save)\/([\w-]{1,60})$/;
const STYLE_PATTERN = /^\/(css\/[\w-]+\.css)$/;
const SCRIPT_PATTERN = /^\/js\/((?:[\w-]+\/)*[\w-]+)\.(?:js|ts)$/;

// ---------- saves ----------

function sendSave(response: ServerResponse, file: string) {
  let text = 'null';
  if (fs.existsSync(file)) {
    text = fs.readFileSync(file, 'utf8');
    JSON.parse(text); // a damaged file has to be an error, or the game would write over it
  }
  response.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
  response.end(text);
}

async function receiveSave(request: IncomingMessage, response: ServerResponse, file: string) {
  let text = '';
  for await (const part of request.setEncoding('utf8')) {
    text += part;
    if (text.length > MAX_SAVE_LENGTH) {
      // the rest is never read, so this connection cannot be used again
      response.writeHead(413, { connection: 'close' }).end();
      return;
    }
  }
  const document: unknown = JSON.parse(text);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  // write a new file and swap it in, so a crash halfway cannot damage the old one
  const newFile = `${file}.new`;
  fs.writeFileSync(newFile, JSON.stringify(document, null, 1));
  fs.renameSync(newFile, file);
  response.writeHead(204).end();
}

async function handleSave(request: IncomingMessage, response: ServerResponse, file: string) {
  const isJson = request.headers['content-type'] === 'application/json';
  if (request.method === 'GET') {
    sendSave(response, file);
  } else if (request.method === 'PUT' && isJson) {
    await receiveSave(request, response, file);
  } else {
    response.writeHead(405).end();
  }
}

// ---------- the page ----------

interface PageFile {
  type: string;
  text: string;
}

function readProjectFile(...names: string[]) {
  const file = path.join(PROJECT_FOLDER, ...names);
  return fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
}

function findPageFile(urlPath: string): PageFile | null {
  if (urlPath === '/' || urlPath === '/index.html') {
    return { type: 'text/html', text: readProjectFile('index.html')! };
  }
  const styleName = STYLE_PATTERN.exec(urlPath)?.[1];
  const style = styleName && readProjectFile(styleName);
  if (style) {
    return { type: 'text/css', text: style };
  }
  const scriptName = SCRIPT_PATTERN.exec(urlPath)?.[1];
  const script = scriptName && readProjectFile('src', `${scriptName}.ts`);
  if (script) {
    return { type: 'text/javascript', text: stripTypeScriptTypes(script) };
  }
  return null;
}

function sendPageFile(response: ServerResponse, urlPath: string) {
  const page = findPageFile(urlPath);
  if (!page) {
    response.writeHead(404).end('Not found');
    return;
  }
  response.writeHead(200, {
    'content-type': `${page.type}; charset=utf-8`,
    'cache-control': 'no-store',
  });
  response.end(page.text);
}

// ---------- the server ----------

async function handleRequest(
  request: IncomingMessage,
  response: ServerResponse,
  port: number,
  savesFolder: string,
) {
  // only the game's own page may read or write, and not other sites open in the browser
  const allowedHosts = [`localhost:${port}`, `127.0.0.1:${port}`];
  if (!allowedHosts.includes(request.headers.host ?? '')) {
    response.writeHead(403).end();
    return;
  }
  const { pathname } = new URL(request.url ?? '/', 'http://localhost');
  const urlPath = decodeURIComponent(pathname);
  const save = SAVE_PATTERN.exec(urlPath);
  if (save) {
    const [, folder, name] = save;
    await handleSave(request, response, path.join(savesFolder, folder, `${name}.json`));
  } else {
    sendPageFile(response, urlPath);
  }
}

/** Starts a server that only this computer can reach. Port 0 picks a free one. */
export function startServer(
  port: number,
  savesFolder: string,
): Promise<{ server: http.Server; port: number }> {
  return new Promise((resolve, reject) => {
    const server = http.createServer((request, response) => {
      const { port: actualPort } = server.address() as AddressInfo;
      handleRequest(request, response, actualPort, savesFolder).catch((error: Error) => {
        console.error(request.method, request.url, error.message);
        if (!response.headersSent) {
          response.writeHead(500);
        }
        response.end();
      });
    });
    server.on('error', reject);
    server.listen(port, '127.0.0.1', () => {
      resolve({ server, port: (server.address() as AddressInfo).port });
    });
  });
}
