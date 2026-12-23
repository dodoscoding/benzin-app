# Benzin

<img src="docs/brand/benzin-logo.png" alt="Benzin logo" width="200" />

[![App checks](https://github.com/dodoscoding/benzin-app/actions/workflows/ci.yml/badge.svg)](https://github.com/dodoscoding/benzin-app/actions/workflows/ci.yml)

**Benzin records your drives in the background and puts your last trip distance on your iPhone Home Screen.**

The goal is to estimate how much fuel is left in the tank using the distance you drive and the fuel you add. The current build tests the first part of that idea. Can an iPhone capture a drive from start to finish while it stays in your pocket?

| After you park | What you can see |
| --- | --- |
| In the app | Start and end times, distance in kilometres, and average moving speed |
| On the widget | Trip count, last trip distance, and the time the app sent the update |

**Project status** · Drive-test prototype for iPhone. The interface is in Turkish. Fill-up logging and fuel estimates are [planned](docs/superpowers/specs/2026-12-22-mobile-app-design.md).

## Try it on an iPhone

Use macOS with Xcode, Node.js 24, and npm. The background tracker and widget need a native iOS build. Run these commands from the repository root with your iPhone connected.

```sh
npm ci
cd app
npx expo run:ios --device
```

1. Open Benzin and tap **Takibi başlat** (Start tracking). Allow motion access and set location access to **Always**. **Takip açık** means tracking is on.
2. Add the **Benzin** widget to your Home Screen. Note your car’s trip meter reading before you leave.
3. After parking, give the tracker about five minutes to detect the stop. Check the widget before opening Benzin, then compare the saved distance with the change on your trip meter.

The [drive-test plan](docs/superpowers/plans/2026-12-22-drive-test-app.md) describes how to check distance accuracy, widget timing, and battery use across three drives.

## Preview the main screen

Rebuild the iOS development app after installing dependencies so it includes `react-native-svg`. Open **Sürüş testi → Ana ekranı dene** and select **Normal**, **Az yakıt**, **Dolu depo** or **Yeni araç** (a car with no entries, so its fuel level is unknown). The preview follows the system theme and Reduce Motion setting. Hold the car name to exit.

Swipe the car or tap the dots to switch views. As in the [approved prototype](app/prototype/birlesik.html), the second view mirrors the first and the third zooms in. Touching the tank moves the liquid without changing the estimate.

Tap **Tahmini menzil** for the range span, **Tümü** for trips, or **Yakıt ekle** and **Km gir** to try sample entries. Both forms use the save time by default. Tap **Şimdi · Değiştir** to enter a past local date and time. For a backdated odometer reading the distance must fall between its neighbouring readings. On **Yakıt**, scroll through the fill-ups to reach both entry buttons. Both screens show what the fuel engine calculates from the history, and every entry or excluded trip recalculates it. The history itself is still a sample kept in memory until storage (#11) replaces it, and the dial is temporary until #13 is finished. Changes last until you leave the preview. No sample entries are written to the drive database.

## Preview the trips screen

In a development build, open **Sürüş testi → Yolculukları dene**. Tap a trip to see its distance, duration, average speed and estimated fuel use. Choose **Bu benim aracım değil** to exclude it, then reopen **Başka araç** and select **Bu benim aracım** to undo. **Boş listeyi göster** previews the empty state.

The preview uses sample trips and follows the system theme. Pressing the back arrow discards the preview changes. Recorded drives stay untouched.

## What counts as a drive?

Benzin uses motion events to start and stop recording. It ignores GPS readings with more than 50 metres of reported uncertainty and trims slow movement at either end of the trip. A drive must cover at least **500 metres** and include **three readings at 7 m/s** (about 25 km/h) **or faster**. Very short drives and slow traffic can fall below those thresholds.

The app stores GPS points and trip summaries in SQLite on the phone. The widget receives only the trip count, latest distance, and update time. You can revoke background location access in iPhone Settings.

## Explore the code

Benzin uses React Native, Expo, and TypeScript.

| Source | Responsibility |
| --- | --- |
| [Tracker](app/src/tracking/tracker.ts) | Handles background location and motion events |
| [Recorder](app/src/tracking/recorder.ts) and [store](app/src/tracking/store.ts) | Save points and recover unfinished drives after a relaunch |
| [Trip calculations](app/src/tracking/trip.ts) | Filter GPS points and calculate distance and moving speed |
| [Fuel engine](packages/fuel-engine/src/estimate.ts) | Calculates the fuel left and the range from trips, fill-ups, odometer and level readings, and learns the car's consumption |
| [Fuel state](app/src/fuel/fuelState.ts) and [history source](app/src/fuel/historySource.ts) | Run the engine for the screens, and define where the history comes from |
| [Car data](packages/car-data/src/details.ts) | Gives the tank size and a realistic consumption for a car from the [researched list](data/turkish-cars.csv) |
| [Drive test](app/src/driveTest.ts) and [widget](app/src/widget/FuelWidget.tsx) | Send and display a snapshot when a trip ends |

## Run the checks

From the repository root, after `npm ci`, run the same checks as [GitHub Actions](.github/workflows/ci.yml).

```sh
npm run typecheck
npm run lint
npm test
(cd app && npx expo export --platform ios)
```
