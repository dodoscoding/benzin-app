// Paints the six cars on setup's first step ahead of time, as painting them on the phone is too slow.
// Run `npm run setup-tiles -w app` again after a reference picture or the painting changes.
import { Buffer } from 'node:buffer';
import { mkdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import Jimp from 'jimp-compact';
import { createServer } from 'vite';

const TILES = {
  'toyota-vitz': ['toyota-vitz-2018', '#225297'],
  'mazda-demio': ['mazda-demio-2017', '#b31b28'],
  'honda-fit': ['honda-fit-2019', '#a6b0bb'],
  'toyota-aqua': ['toyota-aqua-2018', '#f6f5ef'],
  'honda-vezel': ['honda-vezel-2019', '#145646'],
  'nissan-march': ['nissan-march-2019', '#7927da'],
};

const path = (name) => fileURLToPath(new URL(`../src/${name}`, import.meta.url));

// The app's own paint, which only a bundler can import.
const server = await createServer({ configFile: false, server: { middlewareMode: true } });
try {
  const { paint } = await server.ssrLoadModule('/src/garage/garage.ts');
  await mkdir(path('setup/tiles'), { recursive: true });
  for (const [tile, [id, colour]] of Object.entries(TILES)) {
    const { png } = JSON.parse(await readFile(path(`garage/references/${id}.json`), 'utf8'));
    const picture = await Jimp.read(Buffer.from(paint(png, colour), 'base64'));
    picture.resize(360, 240, Jimp.RESIZE_BEZIER);
    await picture.writeAsync(path(`setup/tiles/${tile}.png`));
  }
} finally {
  await server.close();
}
