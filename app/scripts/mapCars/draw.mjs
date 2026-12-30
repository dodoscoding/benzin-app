// Draws the cars of the drivers' map again: `npm run map-cars`. Needs Playwright with Chromium and
// three, which the app itself does not use: `npx -y -p playwright -p three npm run map-cars`.
import { Buffer } from 'node:buffer';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const three = process.env.THREE_DIR ?? join(dirname(require.resolve('three')), '..');
const files = {
  '/': new URL('car.html', import.meta.url),
  '/three.module.js': join(three, 'build/three.module.js'),
  '/three.core.js': join(three, 'build/three.core.js'),
  '/RoomEnvironment.js': join(three, 'examples/jsm/environments/RoomEnvironment.js'),
};
/** In pixels, at three for each point of the driving view. As in `MapCar.tsx`. */
const SIZE = [324, 456];
const GROUND = [420, 840];
const SCALE = 0.338;

const browser = await chromium.launch({
  args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage();
await page.route('**/*', (route) => {
  const path = new URL(route.request().url()).pathname;
  if (!(path in files)) return route.abort();
  const contentType = path === '/' ? 'text/html' : 'text/javascript';
  return route.fulfill({ contentType, body: readFileSync(files[path]) });
});
await page.goto('http://map-cars.localhost/');
await page.waitForFunction(() => globalThis.ready);
const save = (name, url) =>
  writeFileSync(
    new URL(`../../src/driverMap/cars/${name}.png`, import.meta.url),
    Buffer.from(url.split(',')[1], 'base64'),
  );
for (const body of ['sedan', 'hatchback', 'suv']) {
  const [shape, light] = await page.evaluate(
    (args) => globalThis.draw(...args),
    [body, ...SIZE, SCALE],
  );
  save(`${body}-shape`, shape);
  save(`${body}-light`, light);
}
save('ground', await page.evaluate((args) => globalThis.ground(...args), [...GROUND, SCALE]));
await browser.close();
