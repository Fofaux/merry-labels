import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const dir = new URL('../public/fonts/', import.meta.url);
const names = (await readdir(dir)).filter((name) => name.endsWith('.ttf')).sort();
const index = {};
const chunks = [];
let offset = 0;
for (const name of names) {
  const data = await readFile(join(dir.pathname, name));
  index[name] = [offset, data.length];
  chunks.push(data);
  offset += data.length;
}
const root = new URL('../public/', import.meta.url);
await writeFile(new URL('fontpack.bin', root), Buffer.concat(chunks));
await writeFile(new URL('fontpack.json', root), JSON.stringify(index));
console.log(`Packed ${names.length} fonts (${offset} bytes)`);
