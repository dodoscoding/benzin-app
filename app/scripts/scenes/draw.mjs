// Draws the scenes behind the car again: `npm run scenes`, or
// `npm run scenes -- night,night-bare` for some. Needs Playwright with Chromium, which the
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
// The tutorial's roads, on which the car drives, are the bare ones.
const roads = ['sunny', 'sunrise', 'cloudy', 'fog', 'rain', 'snow', 'sunset', 'night'];
const pictures = [...roads, 'sunset-bare', 'night-bare'];
for (const picture of process.argv[2]?.split(',') ?? pictures) {
  const [name, bare] = picture.split('-');
  for (const side of [false, true]) {
    const url = await page.evaluate((args) => globalThis.draw(...args), [name, side, !!bare]);
    const file = `../../src/screens/scenes/${picture}${side ? '-side' : ''}.jpg`;
    writeFileSync(new URL(file, import.meta.url), Buffer.from(url.split(',')[1], 'base64'));
  }
}
await browser.close();
