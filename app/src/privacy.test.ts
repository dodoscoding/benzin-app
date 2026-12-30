/// <reference types="node" />
import { existsSync, globSync, readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { setLanguage } from './i18n';
import { privacyPolicyUrl } from './privacy';

const repo = new URL('../..', import.meta.url).pathname;

afterEach(() => setLanguage('tr'));

describe('the privacy policy', () => {
  it.each([
    ['tr', 'https://dodoscoding.github.io/benzin-app/privacy/', 'site/privacy/index.html'],
    ['en', 'https://dodoscoding.github.io/benzin-app/privacy/en/', 'site/privacy/en/index.html'],
  ] as const)('opens in the app’s language: %s', (language, url, page) => {
    setLanguage(language);
    expect(privacyPolicyUrl()).toBe(url);
    expect(existsSync(repo + page)).toBe(true);
  });
});

/** The service behind each host the app sends something to, as each page of the policy names it. */
const SERVICES: Record<string, { tr: string; en: string }> = {
  'customer.bmwgroup.com': { tr: 'BMW', en: 'BMW' },
  'api-cardata.bmwgroup.com': { tr: 'BMW', en: 'BMW' },
  'auth.volvocars.com': { tr: 'Volvo', en: 'Volvo' },
  'api.volvocars.com': { tr: 'Volvo', en: 'Volvo' },
  'api.vehicle.ford.com': { tr: 'Ford', en: 'Ford' },
  'auth.jlr-vcdp.com': { tr: 'Jaguar Land Rover', en: 'Jaguar Land Rover' },
  'data.jlr-vcdp.com': { tr: 'Jaguar Land Rover', en: 'Jaguar Land Rover' },
  'api.pleos.ai': { tr: 'Pleos', en: 'Pleos' },
  'public.api.connect.skoda-auto.cz': { tr: 'Škoda', en: 'Škoda' },
  'api.open-meteo.com': { tr: 'Open-Meteo', en: 'Open-Meteo' },
  'api.carimageryapi.com': { tr: 'CarImagery', en: 'CarImagery' },
  'identitytoolkit.googleapis.com': { tr: 'Firebase', en: 'Firebase' },
  'securetoken.googleapis.com': { tr: 'Firebase', en: 'Firebase' },
  'www.google.com': { tr: 'Google Maps', en: 'Google Maps' },
};

/** Only named for credit, or opened as a web page: the app sends them nothing of the driver's. */
const LINKS = [
  'www.openstreetmap.org',
  'www.geonames.org',
  'opendatacommons.org',
  'overturemaps.org',
  'cdla.dev',
  'carimage.dev',
  'carimageryapi.com',
  'dodoscoding.github.io',
  // Where the driver makes the keys for a car account.
  'data.jlr.com',
  'developer.ford.com',
  'developer.volvocars.com',
  'go.skoda.eu',
  'pleos.ai',
  'localhost', // where Ford and Volvo end the sign-in: the phone itself
  'raw.githubusercontent.com', // in app.json, for building the app
];

it('names every service the app sends something to, in both languages', () => {
  const root = repo + 'app/';
  const files = globSync(
    [
      'App.tsx',
      'app.json',
      'src/**/*.{ts,tsx,json}',
      '{modules,widget-extension}/**/*.{ts,swift,m}',
    ],
    { cwd: root },
  ).filter((path) => !/\.test\.|^src\/simulation/.test(path));
  // Whatever follows https:// and the like, so that a host put together from parts is not missed either.
  const hosts = new Set(
    files.flatMap((path) =>
      Array.from(
        readFileSync(root + path, 'utf8').matchAll(/(?:https?|wss?):\/\/([^/'"`?#\s)]+)/g),
        (found) => found[1],
      ),
    ),
  );
  const sentTo = [...hosts].filter((host) => !LINKS.includes(host));
  expect(sentTo.sort()).toEqual(Object.keys(SERVICES).sort());

  const turkish = readFileSync(repo + 'site/privacy/index.html', 'utf8');
  const english = readFileSync(repo + 'site/privacy/en/index.html', 'utf8');
  // The map asks for its pictures by itself, without an address in our code. Google is named above.
  const map = { tr: 'Apple Haritalar', en: 'Apple Maps' };
  for (const { tr, en } of [...Object.values(SERVICES), map]) {
    expect(turkish).toContain(tr);
    expect(english).toContain(en);
  }
});
