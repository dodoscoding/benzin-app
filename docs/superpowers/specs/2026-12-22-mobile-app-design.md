# Benzin mobile app: first version design

Date: 22 December 2026. Source: roadmap v0.2, Phase 1, plus the widget brought forward from Phase 3.

## Goal

An iPhone app that estimates the fuel left in a car without connecting to the car. It tracks trips by GPS, learns the car's consumption from fill-ups, and shows the result in the app and in a home screen widget.

It is done when, across 3 cars:

- at least 90% of trips are captured automatically;
- after the second full fill-up, the error measured at the pump is below 10% of tank capacity.

These are roadmap thresholds to be checked with real drives, not guarantees.

## Scope

In: iPhone, one car, background trip detection, fill-ups, odometer readings, on-device storage, small and medium widgets, trip data export for testing. Turkish interface; "Benzin" is a working name.

Out: Android, server, accounts, backup, a vehicle catalogue beyond the bundled list of cars common in Turkey, payments, analytics, Smartcar, OBD-II, plug-in hybrids, LPG, lock screen widgets, App Store release.

The Django API, Docker files, Python CI and old README are removed. Nothing is ported.

## Structure

npm workspaces, all TypeScript:

| Part | Responsibility | Depends on |
|---|---|---|
| `packages/fuel-engine` | Pure functions: history in, estimate out | Nothing |
| `app/src/db` | SQLite schema and queries (expo-sqlite, Drizzle) | SQLite |
| `app/src/tracking` | `TripTracker` interface and its GPS implementation | GPS library |
| `app/src/estimate` | Loads history, runs the engine, publishes the result | The three above, widget |
| `packages/car-data` | List of cars common in Turkey, and the setup values for a chosen one | Nothing |
| `app/src/screens` | Setup, main screen, entry forms | `estimate`, `db`, `car-data` |
| `app/widgets` | Widget layout; displays values, calculates nothing | expo-widgets |

The app needs a development build; it does not run in Expo Go.

`TripTracker` exposes start, stop, permission status and a completed-trip event. Only its implementation imports `react-native-background-geolocation`, so the library can be replaced.

## Data

History is the source of truth. The current level is always recalculated from it and never edited directly.

- **vehicle**: name, tank capacity (L), entered average consumption (L/100 km)
- **trip**: start, end, distance, average moving speed, "not my car" flag
- **trip_point**: time, position, speed, accuracy
- **fill_up**: time, litres, full or partial
- **odometer_reading**: time, km
- **level_reading**: time, level; the first one comes from setup

Raw GPS points never leave the phone automatically. The user can export them through the share sheet, with a warning that the file contains locations, and can delete all data.

## Fuel Engine

Events are processed in time order.

    level after = level before + litres added − km × consumption ÷ 100

- **Limits:** the level stays between 0 and tank capacity.
- **Trip type:** highway if average moving speed is 60 km/h or more, otherwise city.
- **Starting consumption:** city is 1.2 × and highway 0.85 × the entered average.
- **Full fill-up:** the level becomes tank capacity. The pump error is |level before + litres added − capacity| ÷ capacity.
- **Partial fill-up:** litres are added; no learning happens.
- **Level reading:** replaces the current level. Learning skips any full-to-full interval that contains one.
- **Odometer:** if two readings show more km than the tracked trips between them, the missing km are added at the second reading, using the city/highway mix of that period, or the entered average if there were no trips. If they show over 3% fewer, the app asks the user to check for trips in another car and changes nothing.
- **"Not my car" trips** are ignored.

**Learning** happens between two full fill-ups. Fuel really used is the sum of litres added after the first, up to and including the second. The ratio of real to predicted use corrects consumption: the whole correction the first time, half of it afterwards, split between city and highway by their share of predicted fuel. A ratio outside 0.7–1.4 is not learned from; the app asks the user to check the entries, because missed trips are the likely cause.

**Confidence range:** 5% of capacity after a gauge reading or 2% after a full fill-up, plus a share of the fuel used since: 20% before any learning, 10% after one learned interval, 7% after two or more.

**Remaining km** is the level divided by the consumption of the last 10 trips' city/highway mix, or by the entered average when there are no trips.

All constants live in one file. They are starting values to be tuned with recorded trips.

## Trip detection

- A trip starts when the phone detects vehicle motion and ends after 5 stationary minutes.
- Points with accuracy worse than 50 m are dropped. Trips under 500 m are discarded.
- Points are written as they arrive, so an unfinished trip can be closed on next launch.
- If a trip ends in a crash or force-quit, the lost distance is corrected by the next odometer reading.

## Screens and widget

- **Setup:** choose the car from the list, check the filled-in tank capacity and average consumption, enter the gauge level. Both values can be changed, or typed by hand when the car isn't listed. Then comes an explanation of location use, before the iOS permission prompts.
- **Main:** level with its confidence range, remaining km, last correction date, recent trips, add fill-up, add odometer reading. Each trip can be marked "not my car".
- **Settings:** correct the gauge level, export trip data, delete all data.
- **Widget:** fuel %, remaining km, last update time. It shows a prompt to open the app before setup is finished.

The widget is refreshed after every trip and entry, and at most every 10 minutes during a trip.

## When something goes wrong

- **Location denied or "While Using" only:** the main screen says automatic tracking is off and links to iOS Settings. Fill-ups and odometer readings still work.
- **Invalid entry:** rejected with a reason: non-positive litres, more litres than the tank holds, an odometer lower than the previous reading, or a future date.
- **Widget refresh fails:** the app is unaffected; the widget keeps its last value and time, and is refreshed on next launch.

## First step: prove the risky part

Expo's documentation does not say whether a widget can be refreshed while the app is in the background. Before the engine or screens are built, a minimal app is tested on a real iPhone over 3 drives, with the phone locked and the app in the background. It passes if:

- all 3 trips are detected;
- each distance is within 5% of the car's odometer or trip meter;
- the widget updates within 2 minutes of each trip being closed.

If only the widget fails, a small Swift module will refresh it. If tracking fails, the library choice is reopened before further work.

`react-native-background-geolocation` is free in debug builds. Release builds need a paid licence or its 30-day trial. The price must be confirmed before wider testing.

## Testing

- **Engine:** Vitest unit tests for every rule above, written first.
- **Replay:** recorded trips run through the engine and compared with litres at the pump. Real location files are never committed; the repo holds only synthetic ones.
- **App:** database and estimate tests, plus simulator checks of setup, entries, widget and simulated routes.
- **Real iPhone:** detection rate, distance and battery use. The simulator cannot prove these.
- **CI:** GitHub Actions runs type checking, lint and tests on every push and pull request.

## Build order

1. Remove the old setup; create the workspace, app and CI.
2. Background tracking and widget test on a real iPhone.
3. Fuel Engine and storage.
4. Screens and final widget.
5. Three-car test against the goal.
