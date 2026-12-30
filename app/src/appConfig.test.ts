/// <reference types="node" />
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

type Config = { plugins: unknown[]; ios: object; extra?: object };
const appConfig = createRequire(import.meta.url)('../app.config.js') as (given: {
  config: Config;
}) => Config;
const config = { plugins: ['one'], ios: {} };
let home: string;

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), 'benzin-home-'));
  vi.stubEnv('HOME', home);
});
afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(home, { recursive: true, force: true });
});
function saveKey(text: string) {
  mkdirSync(join(home, '.fuellog'));
  writeFileSync(join(home, '.fuellog', 'google-maps.key'), text);
}

it('leaves Google’s map out without a key', () => {
  expect(appConfig({ config }).plugins).toEqual(['one']);
});
it('builds Google’s map with the key in the home folder', () => {
  saveKey('made-up-key-for-this-test\n');
  expect(appConfig({ config }).plugins).toEqual([
    'one',
    ['react-native-maps', { iosGoogleMapsApiKey: 'made-up-key-for-this-test' }],
  ]);
});
it('refuses a file with something else in it, without repeating it', () => {
  saveKey('key: made-up-key-for-this-test');
  expect(() => appConfig({ config })).toThrow(/nothing else/);
  expect(() => appConfig({ config })).not.toThrow(/made-up/);
});

function saveFirebase(entries: string) {
  mkdirSync(join(home, '.fuellog'));
  writeFileSync(
    join(home, '.fuellog', 'GoogleService-Info.plist'),
    `<?xml version="1.0" encoding="UTF-8"?><plist version="1.0"><dict>${entries}</dict></plist>`,
  );
}
const KEY = '<key>API_KEY</key><string>made-up</string>';

it('syncs shared cars with the Firebase project in the home folder, and only with one', () => {
  expect(appConfig({ config }).extra).toBeUndefined();
  saveFirebase(KEY + '<key>DATABASE_URL</key><string>https://example.invalid</string>');
  expect(appConfig({ config }).extra).toEqual({
    sharing: { url: 'https://example.invalid', key: 'made-up' },
  });
});
it('says when the file was downloaded before there was a database', () => {
  saveFirebase(KEY);
  expect(() => appConfig({ config })).toThrow(/Create the Realtime Database/);
});
