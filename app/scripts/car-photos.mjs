// Asks CarImagery for the missing car photos and adds their addresses to the catalog.
// `npm run car-photos -w app` lists what is missing. Add `-- --get 100` to ask for that many.
// Each new photo counts against the account's free 100 a month, and it stops when they are used up.
// The key is read from CARIMAGERY_KEY, unless the environment's proxy adds it. Look at every new
// photo before committing it: they are drawn by a model and can be of the wrong car.
import { readFile, writeFile } from 'node:fs/promises';
import { setTimeout as wait } from 'node:timers/promises';
import { createServer } from 'vite';

const API = 'https://api.carimageryapi.com/v1/';
const file = new URL('../src/garage/catalog.json', import.meta.url);
const key = process.env.CARIMAGERY_KEY;
const asked = process.argv.indexOf('--get');
const count = asked < 0 ? 0 : Number(process.argv[asked + 1]);
if (!Number.isInteger(count) || count < 0) throw Error('--get needs a number');

// The app's own reading, which only a bundler can import.
const server = await createServer({ configFile: false, server: { middlewareMode: true } });
let missing;
try {
  const { missingPhotos } = await server.ssrLoadModule('/src/setup/missingPhotos.ts');
  missing = missingPhotos();
} finally {
  await server.close();
}
if (!count) {
  for (const { name, year } of missing) console.log(name, year);
  console.log(`${missing.length} photos missing`);
  process.exit();
}

async function get(path) {
  const response = await fetch(API + path, {
    headers: key ? { Authorization: `Bearer ${key}` } : {},
  });
  const body = await response.json();
  if (!response.ok) throw Error(body.error?.code ?? String(response.status));
  return body;
}

/** The PNG's address, or nothing when the car can't be drawn. */
async function photo({ name, year }) {
  const [, make, model] = name.match(/^(Alfa Romeo|Aston Martin|Land Rover|\S+) (.+)$/);
  const query = new URLSearchParams({ make, model, year, color: 'red', plate: 'none' });
  for (let tries = 0; tries < 12; tries++) {
    try {
      const answer = await get('images?' + query);
      if (answer.status === 'ready') return answer.image.url.replace(/\.webp$/, '.png');
      await wait(1000 * (answer.retry_after ?? 10));
    } catch (e) {
      if (e.message === 'render_failed' || e.message === 'invalid_parameter') return;
      if (!/rate_limited$/.test(e.message)) throw e;
      await wait(30000);
    }
  }
}

const usage = await get('usage');
const free = Math.max(0, usage.images_included - usage.images_delivered);
console.log(`${free} free photos left in ${usage.month}`);
const catalog = JSON.parse(await readFile(file, 'utf8'));
for (const car of missing.slice(0, Math.min(count, free))) {
  const png = await photo(car);
  const id = `${car.name} ${car.year}`
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-');
  if (!png || catalog.some((c) => c.id === id || c.png === png)) {
    console.log('no photo:', car.name, car.year);
    continue;
  }
  catalog.push({ id, name: car.name, year: car.year, png, ...(car.kktc && { kktc: true }) });
  // Saved one by one, so that nothing paid for is lost.
  await writeFile(file, JSON.stringify(catalog, null, 2) + '\n');
  console.log(id);
}
