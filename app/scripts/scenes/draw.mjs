// Draws the scenes behind the car again: `npm run scenes`. Needs Playwright with Chromium, which the
// app itself does not use: `npx -y -p playwright npm run scenes` when it isn't installed.
import { Buffer } from 'node:buffer';
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({
  args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage();
await page.goto(new URL('scenes.html', import.meta.url).href);
for (const name of ['rain', 'snow', 'sunset', 'night']) {
  for (const side of [false, true]) {
    const url = await page.evaluate((args) => globalThis.draw(...args), [name, side]);
    const file = `../../src/screens/scenes/${name}${side ? '-side' : ''}.jpg`;
    writeFileSync(new URL(file, import.meta.url), Buffer.from(url.split(',')[1], 'base64'));
  }
}
await browser.close();
