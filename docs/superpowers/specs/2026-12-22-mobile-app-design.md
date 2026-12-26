# FueLLog mobile app: first version design

Date: 22 December 2026. Source: roadmap v0.2, Phase 1, plus the widget brought forward from Phase 3.

## Goal

An iPhone app that estimates the fuel left in a car without connecting to the car. It tracks trips by GPS, learns the car's consumption from fill-ups, and shows the result in the app and in a home screen widget.

It is done when, across 3 cars:

- at least 90% of trips are captured automatically;
- after the second full fill-up, the error measured at the pump is below 10% of tank capacity.

These are roadmap thresholds to be checked with real drives, not guarantees.

## Scope

In: iPhone, one car, background trip detection, fill-ups, odometer readings, on-device storage, small and medium widgets, lock screen widgets, trip data export for testing. Turkish interface. The app is called FueLLog.

Out: Android, server, accounts, backup, a vehicle catalogue beyond the bundled list of cars common in Turkey, payments, analytics, Smartcar, OBD-II, plug-in hybrids, LPG, App Store release.

Less typing: the phone notices a stop at a petrol station and asks whether the driver bought fuel, in a notification and on a card. The rules are in [the station question spec (#38)](https://github.com/dodoscoding/benzin-app/issues/38).

Later: answering in the notification itself (#44) and a switch for station questions in the settings (#45). Reading the litres from a photo of the receipt is an optional extra.

The Django API, Docker files, Python CI and old README are removed. Nothing is ported.

## Structure

npm workspaces, all TypeScript:

| Part | Responsibility | Depends on |
|---|---|---|
| `packages/fuel-engine` | Pure functions: history in, estimate out | Nothing |
| `app/src/db` | SQLite schema, queries and the rules for valid entries (expo-sqlite, plain SQL) | SQLite |
| `app/src/tracking` | `TripTracker` interface and its GPS implementation | GPS library |
| `app/src/stations` | Bundled station list, station questions and their notifications | `db`, `tracking`, expo-notifications |
| `app/src/estimate` | Loads history, runs the engine, publishes the result | The three above, widget |
| `packages/car-data` | List of cars common in Turkey, and the setup values for a chosen one | Nothing |
| `app/src/screens` | Setup, main screen, entry forms | `estimate`, `db`, `stations`, `car-data` |
| `app/src/widget` | Widget layout; displays values, calculates nothing | expo-widgets |

The app needs a development build; it does not run in Expo Go.

`TripTracker` exposes start, stop, permission status and a completed-trip event. Only its implementation imports `react-native-background-geolocation`, so the library can be replaced.

## Data

History is the source of truth. The current level is always recalculated from it and never edited directly.

- **car**: name, body type, tank capacity (L), entered average consumption (L/100 km)
- **trip**: start, end, distance, average moving speed, "not my car" flag
- **trip_point**: time, position, speed, accuracy
- **fill_up**: time, litres, full or partial, whether it answers a station question
- **odometer_reading**: time, km
- **level_reading**: time, level; the first one comes from setup
- **station_question**: time of the stop, time it is due, position of the station; deleted when the question closes
- **latest_stop**: time and position of the station, until the car has left it; prevents a second question
- **notification_offer**: whether the driver has answered the question about notifications

There is one car, and nothing can be entered before it is saved. Changing its tank size or entered average keeps the history. Entries of every kind can have an earlier date, be changed, and be deleted permanently. A trip in progress counts towards the estimate, and can be marked "not my car" once it has finished.

The database keeps its drive test name, `drive-test.db`, so the trips recorded with it are kept. Its structure is upgraded in numbered steps, each run once.

Raw GPS points never leave the phone automatically. The user can share the history as a file through the share sheet, and chooses each time whether it has the GPS points. Without locations it has no coordinate anywhere; with them, a warning first says that the file shows where the user has been. Station questions are never in it. The user can delete all data, after one confirmation: tracking stops first, the database is emptied in one step and compacted, and the location library's positions and log, the notifications, left-behind export files and the widget's content are removed. The library only empties its tables, so a small native module compacts its databases with iOS's own SQLite, the one the library uses, and removes the positions and distance driven that it keeps in the app's settings.

## Fuel Engine

The rules, their constants and worked examples are in [the fuel calculation spec (#22)](https://github.com/dodoscoding/benzin-app/issues/22), which replaces what this section first said. In short:

- `packages/fuel-engine` turns the car and its history into one estimate. Nothing it calculates is stored.
- Trips lower the fuel level, using separate city and highway consumption. Partial fill-ups raise it. A full fill-up or a level reading sets it, and until the first of those it is unknown.
- Entries are used in the order they happened, and a trip with an entry inside it is split there by time.
- Odometer readings add missing km, spread over the time between two readings.
- Learning compares two full fill-ups, and waits for a later one when too little fuel was used. A level reading between them does not stop it. A result that can't be right teaches nothing and returns a warning with the measured consumption.
- The range is rounded to 10 km. The span around it covers doubt about both the fuel level and the consumption.

All constants live in one file. They are starting values to be tuned with recorded trips.

## Trip detection

- A trip starts when the phone detects vehicle motion and ends after 5 stationary minutes.
- Points with accuracy worse than 50 m are dropped. Trips under 500 m are discarded.
- Points are written as they arrive, so an unfinished trip can be closed on next launch.
- If a trip ends in a crash or force-quit, the lost distance is corrected by the next odometer reading.

## Screens and widget

- **Setup:** choose the car from the list, check the filled-in tank capacity and average consumption, enter the fuel level. Both values can be changed, or typed by hand when the car isn't listed. Then comes an explanation of location use, before the iOS permission prompts.
- **Main:** fuel level, range (its span is on the fuel page), last correction date, recent trips, add fill-up, add odometer reading, a card for each open station question, and a card while trips can't be recorded properly. Each trip can be marked "not my car".
- **Settings:** enter a level reading, share the history as a file, delete all data.
- **Widget:** fuel %, range, last update time. It shows a prompt to open the app before setup is finished. When trips can't be recorded properly, “Konum kapalı” or “Konum sınırlı” replaces the update time.

The widget is refreshed after every trip and entry, at once when the location warning changes, and at most every 10 minutes during a trip.

## When something goes wrong

- **Trips can't be recorded properly:** a card on the main screen names the problem (iOS never asked, location services off, access refused, only “While Using”, Precise Location off or motion access off) and can't be dismissed. When iOS never asked, its button opens the explanation; for every other problem it opens iOS Settings. Fill-ups and odometer readings still work.
- **Invalid entry:** rejected with a reason: non-positive litres, over 10% more litres than the tank size (the filler neck holds fuel too), an odometer reading that doesn't fit between the ones before and after it, a level outside empty to full, or a future date. The forms and storage share these rules, and storage always applies them.
- **Tank size too small for a saved fill-up:** the change is rejected with a reason.
- **Unusual car values:** a tank outside 20–150 L or an average outside 2–30 L/100 km is saved only after the driver confirms it.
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
