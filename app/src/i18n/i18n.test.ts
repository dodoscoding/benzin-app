/// <reference types="node" />
import { globSync, readFileSync } from 'node:fs';
import ts from 'typescript';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { currentLanguage, decimalSign, onLanguageChanged, percentText, setLanguage, t } from '.';
import { applyLanguage, chooseLanguage, languageFrom, savedLanguage } from './choice';
import { en } from './en';
import { leftText } from '../due/due';
import { fuelDisplay, tankDisplay } from '../screens/main';
import { clock, date, number, timeText } from '../screens/trips';
import { tyreAdvice } from '../weather/advice';

const { kept, phone } = vi.hoisted(() => ({
  kept: new Map<string, string>(),
  phone: { languages: undefined as unknown },
}));
vi.mock('react-native', () => ({ Settings: { get: () => phone.languages } }));
vi.mock('expo-sqlite/kv-store', () => ({
  default: {
    getItemSync: (key: string) => kept.get(key) ?? null,
    setItemSync: (key: string, value: string) => kept.set(key, value),
  },
}));

afterEach(() => {
  kept.clear();
  phone.languages = undefined;
  setLanguage('tr');
});

describe('the choice', () => {
  it('follows the phone until the driver chooses: Turkish, or English for any other language', () => {
    for (const [first, language] of [
      ['tr-CY', 'tr'],
      ['tr', 'tr'],
      ['en-GB', 'en'],
      ['de-DE', 'en'],
    ]) {
      phone.languages = [first, 'tr-TR'];
      applyLanguage();
      expect(currentLanguage()).toBe(language);
    }
    expect(languageFrom('klingon')).toBe('auto');
  });

  it('stays Turkish where the phone names no language', () => {
    applyLanguage();
    expect(currentLanguage()).toBe('tr');
  });

  it('applies at once, tells the listeners, and holds on the next start', () => {
    const heard = vi.fn();
    const stop = onLanguageChanged(heard);
    phone.languages = ['tr-TR'];
    chooseLanguage('en');
    chooseLanguage('en');
    expect(heard).toHaveBeenCalledTimes(1);
    stop();
    setLanguage('tr');
    applyLanguage();
    expect(currentLanguage()).toBe('en');
    chooseLanguage('auto');
    expect([savedLanguage(), currentLanguage()]).toEqual(['auto', 'tr']);
  });
});

describe('English', () => {
  it('fills in values, has one and many, and never shows what tells two meanings apart', () => {
    expect(t('Açık|tema')).toBe('Açık');
    setLanguage('en');
    expect(t('Açık|tema')).toBe('Light');
    expect(t('Açık')).toBe('On');
    expect(leftText(5)).toBe('5 days left');
    expect(leftText(-1)).toBe('ended 1 day ago');
  });

  it('writes numbers, dates and times its own way', () => {
    const time = new Date(2026, 11, 24, 18, 5).getTime();
    expect([number(1234.5, 1), date(time), percentText(59), decimalSign(5.4)]).toEqual([
      '1.234,5',
      '24 Aralık 2026',
      '%59',
      '5,4',
    ]);
    setLanguage('en');
    expect([number(1234.5, 1), date(time), percentText(59), decimalSign('5,4')]).toEqual([
      '1,234.5',
      '24 December 2026',
      '59%',
      '5.4',
    ]);
    expect(clock(time)).toBe('18:05');
    expect(timeText(65 * 60_000)).toBe('1 h 5 min');
  });

  it('puts whole sentences together', () => {
    setLanguage('en');
    expect(tankDisplay(20, 50, true)).toMatchObject({
      percent: '~40%',
      label: 'Tank about 40 percent full, 20.0 litres',
    });
    expect(fuelDisplay({ litres: 20, rangeKm: 300 }, 50).litres?.left).toBe('20.0 L left');
    const measured = {
      frontLeft: 2,
      frontRight: 2.4,
      rearLeft: 2.3,
      rearRight: 2,
      unit: 'bar',
      time: 0,
      temperature: null,
    } as const;
    const target = { front: 2.4, rear: 2.3, estimated: false };
    expect(tyreAdvice(measured, target, null, 0).title).toBe(
      'Front left and rear right tyres: pressure too low',
    );
  });
});

const names = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();

it('has the same values in both languages', () => {
  for (const [turkish, english] of Object.entries(en)) {
    for (const text of [english].flat()) expect(names(text), turkish).toEqual(names(turkish));
  }
});

/** Every text in the code: strings and what stands between tags. */
function textsIn(path: string): string[] {
  const texts: string[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isStringLiteralLike(node) || ts.isTemplateLiteralToken(node)) texts.push(node.text);
    if (ts.isJsxText(node)) texts.push(node.text.replace(/\s+/g, ' ').trim());
    ts.forEachChild(node, visit);
  };
  visit(ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true));
  return texts;
}

/**
 * Only in development builds, or not a text. The places bring their English names along, and shops are
 * called the same in every language.
 */
const NOT_SHOWN = /simulation|placeList\.ts|driverMap\/shops\.ts|TripsPreview|FuelWidget\.tsx|i18n|\.test\./;
const DEVELOPER = [
  'Ana ekranı dene',
  'Örnek veriler',
  'Çıkmak için araç adına basılı tut.',
  'Az yakıt',
  'Yeni araç',
  'Yolculukları dene',
  'Test: yolculuğu başlat',
  'Test: yolculuğu bitir',
  // To the console, and the name of a choice in its own language.
  'Araç bağlantısı okunamadı',
  'Türkçe',
];

it('has an English text for every Turkish one, and none left over', () => {
  const root = new URL('../..', import.meta.url).pathname;
  const files = globSync(['App.tsx', 'src/**/*.{ts,tsx}'], { cwd: root }).filter(
    (path) => !NOT_SHOWN.test(path),
  );
  const texts = new Set(files.flatMap((path) => textsIn(root + path)));
  const known = new Set([...Object.keys(en), ...DEVELOPER]);
  // These letters give Turkish away. A text without any of them has to be spotted by eye.
  const missing = [...texts].filter((text) => /[çğıöşüÇĞİÖŞÜ]/.test(text) && !known.has(text));
  expect(missing).toEqual([]);

  // The Bluetooth module's errors, which the app translates as they come.
  const native = readFileSync(root + 'modules/obd-bluetooth/ios/ObdBluetoothModule.swift', 'utf8');
  const unused = Object.keys(en).filter((key) => !texts.has(key) && !native.includes(`"${key}"`));
  expect(unused).toEqual([]);
});
