// Saving when the game runs from the local server: works like the online database, but keeps files in saves/.

const isLocal = () => ['localhost', '127.0.0.1'].includes(self.location?.hostname);

async function read(path) {
  const r = await fetch('/saves/' + path);
  if (!r.ok) throw new Error('could not read ' + path);
  const d = await r.json();
  return { exists: d !== null, data: () => d };
}

async function write(path, d) {
  const r = await fetch('/saves/' + path, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(d) });
  if (!r.ok) throw new Error('could not save ' + path);
}

// the store, or null when this page was not opened from the local server
export async function openLocalSave() {
  if (!isLocal()) return null;
  await read('save/bank');
  return { doc: path => ({ get: () => read(path), set: d => write(path, d) }) };
}
