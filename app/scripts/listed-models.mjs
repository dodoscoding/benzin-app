// Reads the models that only the fuel list knows, as doing so on the phone is too slow.
// Run `npm run listed-models -w app` again after the fuel list, the catalog or the names change.
import { writeFile } from 'node:fs/promises';
import { createServer } from 'vite';

// The app's own reading, which only a bundler can import.
const server = await createServer({ configFile: false, server: { middlewareMode: true } });
try {
  const { readListedModels } = await server.ssrLoadModule('/src/setup/carFinder.ts');
  const file = new URL('../src/setup/listedModels.json', import.meta.url);
  await writeFile(file, JSON.stringify(readListedModels(), null, 2) + '\n');
} finally {
  await server.close();
}
