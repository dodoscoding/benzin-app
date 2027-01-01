// What CI runs, so that a change can be checked the same way before pushing: `npm run check`.
// Every check runs even when another fails. `npm run check -- lint test` runs only those, and
// `npm run check -- --skip lint test` all but those.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const app = join(root, 'app');
const logs = mkdtempSync(join(tmpdir(), 'benzin-check-'));
const inCi = Boolean(process.env.CI);
const TAIL = 60;

const run = (command, args, cwd = root) =>
  new Promise((resolve) => {
    let output = '';
    const child = spawn(command, args, { cwd, env: { ...process.env, CI: '1' } });
    child.stdout.on('data', (data) => (output += data));
    child.stderr.on('data', (data) => (output += data));
    child.on('error', (error) => resolve({ ok: false, output: String(error) }));
    child.on('close', (code) => resolve({ ok: code === 0, output }));
  });

/** Runs a script that rewrites committed files, and fails if that changed any of them. */
const generated = (script, folder) => async () => {
  const read = () =>
    new Map(
      readdirSync(join(root, folder))
        .sort()
        .map((name) => [
          name,
          createHash('sha1').update(readFileSync(join(root, folder, name))).digest('hex'),
        ]),
    );
  const before = read();
  const result = await run('npm', ['run', script, '-w', 'app']);
  if (!result.ok) return result;
  const after = read();
  const stale = [...after.keys()].filter((name) => before.get(name) !== after.get(name));
  if (!stale.length) return result;
  return {
    ok: false,
    output: `${folder} was out of date and has been rewritten; commit it: ${stale.join(', ')}`,
  };
};

// This writes into src, so it finishes before anything reads it.
const first = {
  'widget-cars': generated('widget-cars', 'app/src/widget/cars'),
};

const together = {
  typecheck: () => run('npm', ['run', 'typecheck']),
  lint: () => run('npm', ['run', 'lint']),
  test: () => run('npm', ['test']),
  bundle: () =>
    run('npx', ['expo', 'export', '--platform', 'ios', '--output-dir', join(logs, 'export')], app),
  // Runs our Expo plugins, which fail when the Xcode project they change no longer looks as expected.
  prebuild: async () => {
    const ios = join(app, 'ios');
    if (existsSync(ios)) return { ok: true, skipped: 'app/ios exists', output: '' };
    try {
      return await run('npx', ['expo', 'prebuild', '--platform', 'ios', '--no-install'], app);
    } finally {
      rmSync(ios, { recursive: true, force: true });
    }
  },
};

const args = process.argv.slice(2);
const skip = args[0] === '--skip';
const asked = skip ? args.slice(1) : args;
const wanted = (name) => (skip ? !asked.includes(name) : !asked.length || asked.includes(name));
const unknown = asked.filter((name) => !(name in first) && !(name in together));
if (unknown.length) {
  console.error(`No such check: ${unknown.join(', ')}`);
  console.error(`Checks: ${Object.keys({ ...first, ...together }).join(', ')}`);
  process.exit(2);
}

const failed = [];
const check = async ([name, start]) => {
  if (!wanted(name)) return;
  const from = Date.now();
  const { ok, skipped, output } = await start();
  const seconds = ((Date.now() - from) / 1000).toFixed(1);
  console.log(skipped ? `- ${name} skipped: ${skipped}` : `${ok ? '✓' : '✗'} ${name} ${seconds}s`);
  if (!ok) failed.push({ name, output });
};

for (const entry of Object.entries(first)) await check(entry);
await Promise.all(Object.entries(together).map(check));

for (const { name, output } of failed) {
  const log = join(logs, `${name}.log`);
  writeFileSync(log, output);
  const lines = output.trimEnd().split('\n');
  // CI keeps everything, so that GitHub can turn errors into annotations.
  const shown = inCi ? lines : lines.slice(-TAIL);
  const cut = lines.length - shown.length;
  console.log(`\n── ${name} failed${cut ? ` (${cut} earlier lines in ${log})` : ''} ──`);
  console.log(shown.join('\n'));
}
if (failed.length) {
  console.log(`\nFailed: ${failed.map(({ name }) => name).join(', ')}`);
  process.exit(1);
}
rmSync(logs, { recursive: true, force: true });
