/// <reference types="node" />
import { existsSync, readFileSync } from "node:fs";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { beforeEach, expect, it, vi } from "vitest";
import { SCENES } from "./screens/scenes";

// The real storage code on Node's SQLite, through the few calls of expo-sqlite that it uses.
let sqlite: DatabaseSync;
vi.mock("expo-sqlite", () => ({
  openDatabaseSync: () => ({
    execSync: (sql: string) => sqlite.exec(sql),
    getAllSync: (sql: string, params: SQLInputValue[] = []) =>
      sqlite.prepare(sql).all(...params),
    getFirstSync: (sql: string, params: SQLInputValue[] = []) =>
      sqlite.prepare(sql).get(...params) ?? null,
    runSync(sql: string, params: SQLInputValue[] = []) {
      const { changes, lastInsertRowid } = sqlite.prepare(sql).run(...params);
      return { changes, lastInsertRowId: lastInsertRowid };
    },
    withTransactionSync(task: () => void) {
      sqlite.exec("BEGIN");
      try {
        task();
        sqlite.exec("COMMIT");
      } catch (error) {
        sqlite.exec("ROLLBACK");
        throw error;
      }
    },
  }),
}));
const stored = new Map<string, string>();
vi.mock("expo-sqlite/kv-store", () => ({
  default: {
    getItemSync: (key: string) => stored.get(key) ?? null,
    setItemSync: (key: string, value: string) => void stored.set(key, value),
    removeItemSync: (key: string) => void stored.delete(key),
  },
}));

const publish = vi.fn<(json: string) => void>();
const activate = vi.fn<(id: string) => void>();
vi.mock("react-native", () => ({
  NativeModules: {
    FuelBridge: {
      publish,
      activate,
      connected() {},
      routes() {},
      emptyGarage() {},
    },
  },
  NativeEventEmitter: class {
    addListener = () => ({ remove() {} });
  },
  AppState: {
    currentState: "background",
    addEventListener: () => ({ remove() {} }),
  },
}));
vi.mock("./garage/GarageScreen", () => ({ savedFinish: () => undefined }));
vi.mock("./stations/notifications", () => ({
  stationNotifier: { schedule() {}, cancel() {} },
}));
vi.mock("./tracking/tracker", () => ({
  currentLocationProblem: () => null,
  onLocationProblemChanged() {},
  onTrackingWake() {},
  prepareTracking() {},
}));

const NOW = new Date(2026, 11, 24, 12, 0).getTime();
const MINUTE = 60_000;
const CAR = {
  name: "C 200",
  bodyType: "sedan",
  tankLitres: 50,
  averageConsumption: 7,
} as const;

/** What was sent since the last call, and whether the widgets were redrawn for it. */
function sent() {
  const all = publish.mock.calls.map(
    ([json]) => JSON.parse(json) as Record<string, string>,
  );
  publish.mockClear();
  return { all, redrawn: all.filter(({ quiet }) => !quiet) };
}

async function launch() {
  vi.resetModules();
  const history = await import("./db/history");
  const { tripStore } = await import("./tracking/store");
  const { prepareDriveTest } = await import("./driveTest");
  const { setPaused } = await import("./tracking/pause");
  history.saveCarAndLevel(CAR, 0.8);
  await prepareDriveTest();
  sent();
  /** One point every 5 seconds at 72 km/h, from one minute to another. */
  const drive = (from: number, to: number) => {
    for (let s = from * 60; s <= to * 60; s += 5) {
      vi.setSystemTime(NOW + s * 1000);
      tripStore.addPoint({
        id: String(s),
        time: Date.now(),
        latitude: 41 + (s * 20) / 111_195,
        longitude: 29,
        accuracy: 5,
        speed: 20,
      });
    }
  };
  return { ...history, tripStore, drive, setPaused };
}

beforeEach(() => {
  sqlite = new DatabaseSync(":memory:");
  stored.clear();
  vi.useFakeTimers({ now: NOW, toFake: ["Date", "setInterval"] });
  publish.mockClear();
  activate.mockClear();
  stored.clear();
});

it("redraws the widgets every 10 minutes during a trip, and the drive card every minute", async () => {
  const app = await launch();
  app.drive(1, 60);
  const { all, redrawn } = sent();
  expect(all.length).toBeGreaterThan(50);
  expect(redrawn.length).toBeGreaterThanOrEqual(5);
  expect(redrawn.length).toBeLessThanOrEqual(6);
  expect(all.at(-1)!.last).toMatch(/^Sürüş 7\d/);
});

it("gives the drive card the trip in progress and the own place it began at, until it ends", async () => {
  const app = await launch();
  const { savePlace } = await import("./places/store");
  savePlace({ latitude: 41 + 1200 / 111_195, longitude: 29 }, "home");
  app.drive(1, 5);
  expect(sent().all.at(-1)).toMatchObject({
    tripKm: expect.stringMatching(/^\d,\d$/),
    tripSince: String((NOW + MINUTE) / 1000),
    tripFrom: "Ev",
    tripIcon: "home",
    tripLeft: "çıkış 12:01",
  });
  app.tripStore.closeOpenPoints(null);
  app.levelReadings.add({ time: Date.now(), level: 0.5 });
  expect(sent().all.at(-1)).toMatchObject({
    tripKm: "",
    tripSince: "",
    tripFrom: "",
  });
});

it("redraws them at once for an entry and at the end of the trip", async () => {
  const app = await launch();
  app.drive(1, 3);
  expect(sent().redrawn).toEqual([]);
  app.levelReadings.add({ time: Date.now(), level: 0.5 });
  expect(sent().redrawn).toMatchObject([{ percent: "%50" }]);
  app.drive(4, 5);
  expect(sent().redrawn).toEqual([]);
  app.tripStore.closeOpenPoints({
    startedAt: NOW + MINUTE,
    endedAt: Date.now(),
    distanceKm: 5,
    averageMovingKmh: 72,
  });
  expect(sent().redrawn).toMatchObject([
    { last: expect.stringMatching(/^Son sürüş/) },
  ]);
});

it("redraws them at once when tracking is switched off and on again", async () => {
  const app = await launch();
  app.setPaused(true);
  expect(sent().redrawn).toMatchObject([{ updated: "Takip kapalı" }]);
  app.setPaused(false);
  expect(sent().redrawn).toMatchObject([
    { updated: expect.stringMatching(/^Güncelleme /) },
  ]);
});

it("gives the widgets a car that was just added as the open one, once they have its content", async () => {
  const app = await launch();
  expect(activate.mock.calls).toEqual([["1"]]);
  activate.mockClear();
  expect(app.addCar({ ...CAR, name: "Polo" }, 0.5)).toBeNull();
  expect(sent().redrawn.at(-1)).toMatchObject({
    vehicle: "2",
    name: "Polo",
    percent: "%50",
  });
  expect(activate.mock.calls).toEqual([["2"]]);
});

// Nothing here can compile the widgets, so this only sees that they still follow the open car.
it("has an Aracım widget without a chosen car follow the open car", () => {
  const source = (name: string) =>
    readFileSync(
      new URL(`../widget-extension/${name}`, import.meta.url),
      "utf8",
    );
  const widgets = source("FuelWidgets.swift");
  expect(widgets).toContain(
    'kind:"FuelWidget", intent:PickVehicle.self, provider:Provider())',
  );
  expect(widgets).toContain("var fallbackIndex: Int?");
  expect(widgets).toContain('FuelSnapshot.read("active")');
  const switched = source("FuelSnapshot.swift")
    .split("func activate(")[1]!
    .split("@objc")[0];
  expect(switched).toContain('reloadTimelines(ofKind:"FuelWidget")');
});

it("redraws the widgets at once when another road is chosen", async () => {
  await launch();
  const { saveScene } = await import("./screens/savedScene");
  saveScene("snow");
  expect(sent().redrawn.at(-1)).toMatchObject({ vehicle: "1", scene: "snow" });
});

it("has the near drops and flakes for both sizes of the widget", () => {
  for (const name of [
    "rain-near-small",
    "rain-near-medium",
    "snow-near-small",
    "snow-near-medium",
  ])
    expect(
      existsSync(
        new URL(`./widget/scenes/widget-${name}.png`, import.meta.url),
      ),
    ).toBe(true);
});

it("has a picture for the widgets of every road, seen from every side", () => {
  const swift = readFileSync(
    new URL("../widget-extension/FuelWidgets.swift", import.meta.url),
    "utf8",
  );
  for (const scene of SCENES.filter((name) => name !== "plain")) {
    expect(swift).toContain(`case "${scene}":`);
    for (const view of ["front", "mirrored", "side"])
      for (const size of ["small", "medium"]) {
        const file = `./widget/scenes/widget-${scene}-${view}-${size}.jpg`;
        expect(existsSync(new URL(file, import.meta.url)), file).toBe(true);
      }
  }
});
