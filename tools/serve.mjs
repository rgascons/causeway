// A small local web server for playing the game: npm start, then open http://localhost:8791
// It also keeps gold, upgrades and run logs as files in saves/, which git ignores.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..'), port = +process.env.PORT || 8791;
const saves = path.resolve(process.env.SAVES || path.join(root, 'saves'));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const LIMIT = 2e6; // bytes in one save; a long run's log is about 60,000

function sendSave(res, file) {
  let text = 'null';
  if (fs.existsSync(file)) {
    text = fs.readFileSync(file, 'utf8');
    JSON.parse(text); // a damaged file is an error, so the game never writes over it
  }
  res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(text);
}

async function writeSave(req, res, file) {
  let text = '';
  for await (const part of req.setEncoding('utf8')) {
    text += part;
    if (text.length > LIMIT) {
      res.writeHead(413).end();
      return;
    }
  }
  const data = JSON.parse(text);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  // write beside it and swap, so a crash halfway cannot damage the old save
  fs.writeFileSync(file + '.new', JSON.stringify(data, null, 1));
  fs.renameSync(file + '.new', file);
  res.writeHead(204).end();
}

async function answer(req, res) {
  // only this computer's own page may read or write, not other sites open in the browser
  if (![`localhost:${port}`, `127.0.0.1:${port}`].includes(req.headers.host)) {
    res.writeHead(403).end();
    return;
  }
  const name = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const save = name.match(/^\/saves\/(runs|save)\/([\w-]{1,60})$/);
  if (save) {
    const file = path.join(saves, save[1], save[2] + '.json');
    if (req.method == 'GET') return sendSave(res, file);
    if (req.method == 'PUT' && req.headers['content-type'] == 'application/json') return writeSave(req, res, file);
    res.writeHead(405).end();
    return;
  }
  const file = path.join(root, name == '/' ? 'index.html' : name), type = TYPES[path.extname(file)];
  if (!type || !file.startsWith(root + path.sep) || !fs.existsSync(file)) {
    res.writeHead(404).end('Not found');
    return;
  }
  res.writeHead(200, { 'content-type': type + '; charset=utf-8', 'cache-control': 'no-store' });
  fs.createReadStream(file).pipe(res);
}

http.createServer((req, res) => {
  answer(req, res).catch(e => {
    console.error(req.method, req.url, e.message);
    if (!res.headersSent) res.writeHead(500);
    res.end();
  });
}).listen(port, '127.0.0.1', () => console.log(`Causeway: http://localhost:${port}\nSaving to ${saves}`));
