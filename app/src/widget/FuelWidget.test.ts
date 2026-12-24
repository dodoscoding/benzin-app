/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createContext, runInContext } from 'node:vm';
import { expect, it } from 'vitest';
import * as widgetContent from './widgetContent';

// The widget is not run as part of the app: it is compiled to a string, which iOS evaluates in the
// bundle of expo-widgets. These tests do the same, so that a crash there is a failure here.
const load = createRequire(import.meta.url);
const { code } = load('@babel/core').transformFileSync(load.resolve('./FuelWidget.tsx'), {
  babelrc: false,
  configFile: false,
  presets: [load.resolve('babel-preset-expo')],
  caller: { name: 'metro', platform: 'ios' },
});

/** What the file passes to createWidget. */
let layout = '';
let initialProps: object | undefined;
const modules: Record<string, object> = {
  'expo-widgets': {
    createWidget(_name: string, source: string, props?: object) {
      layout = source;
      initialProps = props;
    },
  },
  './widgetContent': widgetContent,
};
new Function('require', 'exports', code)((name: string) => modules[name] ?? {}, {});

const context = createContext({});
runInContext(
  readFileSync(load.resolve('expo-widgets/bundle/build/ExpoWidgets.bundle'), 'utf8'),
  context,
);
context.__expoWidgetLayout = runInContext(`(${layout})`, context);

type Node = { type: string; props: { text?: unknown; children?: unknown; modifiers?: { $type: string }[] } };

/** The texts that the small widget would draw, in order, each with its modifiers. */
function texts(props: object | undefined) {
  const found: { text: unknown; modifiers: { $type: string }[] }[] = [];
  const visit = (node: unknown) => {
    if (Array.isArray(node)) return node.forEach(visit);
    if (!node || typeof node !== 'object') return;
    const { type, props } = node as Node;
    if (type === 'TextView') found.push({ text: props.text, modifiers: props.modifiers ?? [] });
    visit(props.children);
  };
  visit(
    context.__expoWidgetRender(props, { widgetFamily: 'systemSmall', colorScheme: 'light' }),
  );
  return found;
}

it('asks for a car before the app has sent anything', () => {
  expect(initialProps).toEqual(widgetContent.NO_CAR);
  // iOS's placeholder can ask without any props.
  for (const props of [initialProps, undefined, {}]) {
    expect(texts(props).map(({ text }) => text)).toEqual(['Aracını eklemek için aç']);
  }
});

const UPDATED = new Date(2026, 7, 28, 23, 59).getTime();
const content = (level: number | null) => ({
  ...widgetContent.widgetContent(
    {
      car: { name: 'C 200', bodyType: 'sedan', tankLitres: 80, averageConsumption: 4 },
      trips: [],
      fillUps: [],
      odometerReadings: [],
      levelReadings: level === null ? [] : [{ time: UPDATED, level }],
    },
    new Date(2027, 0, 1).getTime(),
  ),
  images: { aspect: 0.4 },
  car: { aspect: 0.4 },
});

it.each([
  ['the longest date', content(0.75), '28 Ağustos 2026 23:59'],
  ['the unknown level', content(null), 'Yakıt seviyesi bilinmiyor'],
])('keeps %s on one line, smaller if it has to be', (_, props, expected) => {
  const [shown] = texts(props).filter(({ text }) => text === expected);
  expect(shown.modifiers.map(({ $type }) => $type)).toEqual(
    expect.arrayContaining(['lineLimit', 'minimumScaleFactor']),
  );
});
