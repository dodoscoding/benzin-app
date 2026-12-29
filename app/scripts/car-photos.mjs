// Asks CarImagery for the missing car photos and adds their addresses to the catalog.
// `npm run car-photos -w app` lists what is missing. Add `-- --get 100` to get that many.
// It stops when the month's free photos are used up, unless `--paid` lets it spend the credit too.
// The key is read from CARIMAGERY_KEY, unless the environment's proxy adds it. Look at every new
// photo before committing it: they are drawn by a model and can be of the wrong car. They are kept
// in garage-assets, outside Git, where new.html shows them all.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { setTimeout as wait } from 'node:timers/promises';
import { decode } from 'fast-png';
import { createServer } from 'vite';

const API = 'https://api.carimageryapi.com/v1/';
const EURO_PER_PHOTO = 0.02;
const file = new URL('../src/garage/catalog.json', import.meta.url);
const folder = new URL('../../garage-assets/', import.meta.url);
const key = process.env.CARIMAGERY_KEY;
const paid = process.argv.includes('--paid');
const asked = process.argv.indexOf('--get');
const count = asked < 0 ? 0 : Number(process.argv[asked + 1]);
if (!Number.isInteger(count) || count < 0) throw Error('--get needs a number');

/** CarImagery takes a car for a passenger car unless it is told otherwise. */
const COMMERCIAL =
  /^(?:Ford (?:Ranger|Transit|F-150)|Toyota (?:Hilux|Tacoma)|Mitsubishi L200|Nissan Navara|Volkswagen Amarok|Isuzu D-Max)\b/;
/** The body, for models whose name alone brings another car. */
const VARIANTS = { 'Ford Mustang': 'Coupe', 'Ford Transit': 'Panel van' };

// The app's own reading, which only a bundler can import.
const server = await createServer({ configFile: false, server: { middlewareMode: true } });
let missing;
try {
  const { missingPhotos } = await server.ssrLoadModule('/src/setup/missingPhotos.ts');
  missing = missingPhotos();
} finally {
  await server.close();
}
// First the generations of the cars most seen in Cyprus: name, the year to ask for, and the years
// that generation was sold. What isn't in that list follows, by year alone.
const wanted = JSON.parse(await readFile(new URL('wanted-photos.json', import.meta.url), 'utf8')).map(
  ([name, year, from, to]) => ({ name, year, from, to, kktc: true }),
);
const catalog = JSON.parse(await readFile(file, 'utf8'));
const idOf = ({ name, year }) =>
  `${name} ${year}`
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-');
missing = [
  ...wanted,
  ...missing.filter(({ name }) => !wanted.some((car) => car.name === name)),
].filter((car) => !catalog.some(({ id }) => id === idOf(car)));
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
  if (response.ok) return body;
  const { code = response.status, message = '', parameter = '' } = body.error ?? {};
  throw Object.assign(Error(`${code} ${parameter} ${message}`), {
    code,
    retryAfter: Number(response.headers.get('retry-after')) || 30,
  });
}

/** The PNG's address, or nothing when the car can't be drawn. Any other error ends the script. */
async function photo({ name, year }) {
  const [, make, model] = name.match(/^(Alfa Romeo|Aston Martin|Land Rover|\S+) (.+)$/);
  const query = new URLSearchParams({ make, model, year, color: 'red', plate: 'none' });
  if (COMMERCIAL.test(name)) query.set('category', 'light commercial vehicle');
  if (VARIANTS[name]) query.set('variant', VARIANTS[name]);
  for (let tries = 0; tries < 12; tries++) {
    try {
      const answer = await get('images?' + query);
      if (answer.status === 'ready') return answer.image.url.replace(/\.webp$/, '.png');
      await wait(1000 * (answer.retry_after ?? 10));
    } catch (e) {
      if (e.code === 'render_failed') return;
      if (!/rate_limited$/.test(e.code)) throw e;
      await wait(1000 * e.retryAfter);
    }
  }
}

/** The file, if the app can paint it. */
async function download(png) {
  const response = await fetch(png);
  if (!response.ok) throw Error(`${response.status} ${png}`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  const { width, height, channels, depth } = decode(bytes);
  return width === 600 && height === 400 && channels === 4 && depth === 8 ? bytes : undefined;
}

const usage = await get('usage');
const free = Math.max(0, usage.images_included - usage.images_delivered);
const credit = paid ? Math.floor((usage.balance_eur ?? 0) / EURO_PER_PHOTO + 1e-6) : 0;
console.log(`${free} free photos left in ${usage.month}` + (paid ? `, ${credit} on credit` : ''));
await mkdir(folder, { recursive: true });
const added = [];
let delivered = 0;
// A car that can't be drawn costs nothing, so the next one takes its place.
for (const car of missing) {
  if (added.length >= count || delivered >= free + credit) break;
  const png = await photo(car);
  if (png) delivered++;
  const id = idOf(car);
  if (!png || catalog.some((c) => c.png === png)) {
    console.log('no photo:', car.name, car.year);
    continue;
  }
  const bytes = await download(png);
  if (!bytes) {
    console.log('not a photo the app can paint:', car.name, car.year, png);
    continue;
  }
  await writeFile(new URL(id + '.png', folder), bytes);
  const { name, year, from, to, kktc } = car;
  catalog.push({ id, name, year, png, ...(kktc && { kktc }), ...(from && { from, to }) });
  added.push({ id, title: `${name} ${from ? `${from}-${to}` : year}` });
  // Saved one by one, so that nothing paid for is lost.
  await writeFile(file, JSON.stringify(catalog, null, 2) + '\n');
  await writeFile(
    new URL('new.html', folder),
    '<meta charset="utf-8"><style>figure{display:inline-block;margin:8px;font:16px system-ui}</style>' +
      added
        .map((a) => `<figure><img src="${a.id}.png" width="300"><figcaption>${a.title}</figcaption></figure>`)
        .join(''),
  );
  console.log(id);
}
console.log(`${added.length} photos added. Look at each one in garage-assets/new.html`);
