# FueLLog

<img src="docs/brand/benzin-logo.png" alt="FueLLog logo" width="200" />

**FueLLog aims to help drivers decide when to refuel before they get in the car.** The goal is to show how much fuel is left and how far it should take them, right on their iPhone Home Screen.

The first version is designed for drivers in Turkey who use one car. Its interface is in Turkish and English, and it uses data for cars common in Turkey. It requires no connection to the vehicle or extra hardware.

## How it will work

Drivers will choose their car and log fuel purchases, including partial fill-ups. FueLLog will record distance automatically so drivers can skip keeping a mileage log. Over time, full fill-ups will help FueLLog learn how much fuel the car uses in city and highway driving.

For example, a driver might see **~470 km** on the Home Screen. In the app, they could check a wider estimate of **436–508 km** to see how much the range could vary.

## What works today

**FueLLog is an iPhone prototype for road testing.** It records real trips and estimates the fuel left from them and from what the driver enters.

| Feature | Current status |
| --- | --- |
| Automatic trip recording | After the driver allows location access, the app records distance, start and end times, and average moving speed in the background. |
| When tracking can't work | A card on the main screen names the problem (location not allowed, location services off, not "Always", Precise Location off, or motion access off) and leads to where it can be fixed. |
| Widgets | On the Home Screen (small and medium) and the lock screen (round, rectangular and the line above the clock), for iOS 17 and later. **Aracım** and **İkinci aracım** show a car you choose, **Aktif araç** the one open in the app. Until you choose, **Aracım** also follows the open car and **İkinci aracım** shows the second one. On the Home Screen they show the car, with its garage photo if it has one, filled with colour up to the fuel level, the range, the percentage and the time of the last update, in amber when fuel is low. The rectangular lock screen widget shows the percentage large, the range beside it and the time of the last update below, with a warning symbol and “Az yakıt” when fuel is low. With one car in the garage it also has a bar that shows how full the tank is, with more than one the car's name. The round one has a ring, open at the bottom, that fills up to the fuel level, with the percentage in the middle and a pump symbol, or the warning symbol when fuel is low. The line above the clock has the percentage and the range, after the same symbol. Neither has room for the time or the location warning. The numbers and the time need a known fuel level. When trips can't be recorded properly, “Konum kapalı” or “Konum sınırlı” replaces the time on the Home Screen and in the rectangular widget, and “Takip kapalı” does while the driver keeps tracking switched off. |
| Drive card | While the phone is connected to a paired car's sound system, a Live Activity on the lock screen shows that car's fuel and range. |
| Your car | Drivers can save their car, log fill-ups, enter odometer readings and exclude trips taken in another car. Everything stays on the phone. Setup asks one question at a time and fills in the tank size and consumption from the model. |
| Station questions | After a stop of at least 3 minutes at a petrol station in Cyprus, the app asks whether the driver bought fuel: in a notification for drivers who allow it, and always on a card in the app. The station is recognised on the phone, without a connection. |
| Seyrüsefer and insurance | The driver can enter the last valid day of each car's seyrüsefer (road licence) and insurance: on the card on the main screen, which always shows both, or on the car's page under **Araçlarım**. The app reminds 7, 15 or 30 days ahead, the day before, on the last day, and 1 and 7 days after it, at 10:00. The card turns amber from the first reminder on. Tapping a reminder opens the dates, that car's first. **Yeniledim** then proposes the date a year on, which the driver checks and saves. |
| Tyre pressure | The driver enters the pressure of all four tyres in bar, psi or kPa, and sees them on a drawing of the car from above. Next to them stands what the app recommends: the usual pressure for that kind of car, marked as an estimate, or the value from the car's label once the driver enters it. Cold nights ahead, or winter without a forecast, add 0.1 bar. Pickups, vans and electric cars get no estimate. |
| Sharing the history | The driver can share the car, trips and entries as one file, with or without GPS points. The app deletes its copy after sharing. |
| A car two people drive | Every car has a permanent id. **Araçlarım → the car → Arabayı paylaş** sends the car with its fuel, km, the times and distances of its trips and its Bluetooth address, never routes or places. The other driver opens the file with **Paylaşılan arabayı ekle**, and their phone then knows the car by its Bluetooth. In a build with a [Firebase project](#sync-shared-cars) that file is an invitation for one person, and from then on the phones sync by themselves. There the file is rarely needed: when a second phone pairs the same car's Bluetooth, it offers to ask the first driver, who lets it in with one tap. If **Araba kodu** on the car's page differs between the two phones, they see different addresses and need the file. The owner can remove a person. In a build without one, sharing again brings both phones' entries together, without doubles. |
| Fuel and range estimates | Calculated from recorded drives and saved entries, and shown in the app and on the widget. |

GPS points and trip summaries stay on the phone. Recording requires motion and background location access. Drivers can revoke location access in iPhone Settings.

## How we’ll measure success

The [first version plan](docs/superpowers/specs/2026-12-22-mobile-app-design.md) sets two targets for road tests across three cars. Results are still pending.

- **Trip coverage** — Capture at least 90% of drives automatically.
- **Fuel accuracy** — After the second full fill-up, keep the difference between estimated and actual fuel at the pump below 10% of tank capacity. For a 50-litre tank, that means an error of less than 5 litres.

## License

FueLLog is proprietary. The [license](LICENSE) reserves rights in the app, its code and its original assets. The [petrol station list](app/src/stations/stations.ts) is excluded: it is a database from OpenStreetMap, © OpenStreetMap contributors, available under the [ODbL](https://opendatacommons.org/licenses/odbl/1-0/). So is the [list of car parks](app/src/driverMap/parking.ts), from the same database and under the same license. The [names of stations and garages](app/src/driverMap/shops.ts) come from [Overture Maps](https://overturemaps.org), available under the [CDLA-Permissive-2.0](https://cdla.dev/permissive-2-0/). `python3 app/scripts/driver_places.py` downloads both again. The [list of places](app/src/screens/placeList.ts) contains data from [GeoNames](https://www.geonames.org), available under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The instructions below are for authorized developers and testers.

## Development and testing

[![App checks](https://github.com/dodoscoding/benzin-app/actions/workflows/ci.yml/badge.svg)](https://github.com/dodoscoding/benzin-app/actions/workflows/ci.yml)

### Try it on an iPhone

Use macOS with Xcode, Node.js 24, and npm. The background tracker and widget need a native iOS build. Run these commands from the repository root with your iPhone connected.

```sh
npm ci
cd app
npx expo run:ios --device
```

That build loads its JavaScript from the Mac, so it can't be used on the road. For test drives, put the JavaScript inside the app. After `npx expo prebuild --platform ios`, choose the signing team for every target in Xcode, then run this in `app/ios`:

```sh
xcrun devicectl list devices   # shows the iPhone's identifier
PHONE=<identifier>
EMBED_JS=1 SKIP_BUNDLING_METRO_IP=1 xcodebuild -workspace FueLLog.xcworkspace -scheme FueLLog \
  -configuration Debug -destination "id=$PHONE" -derivedDataPath build -allowProvisioningUpdates build
xcrun devicectl device install app --device "$PHONE" build/Build/Products/Debug-iphoneos/FueLLog.app
```

Before driving, turn on airplane mode, swipe the app away and check that it opens again.

To install a test build beside the released app, or over an earlier test build, give it its own identifier and name, and create the iOS project again:

```sh
BENZIN_APP_ID=com.example.benzin BENZIN_APP_NAME="Benzin Test" npx expo prebuild --platform ios --clean
```

The small maps of the trips are always Apple's. The large one is Apple's too, unless there is a key for Google's. To build with Google's map, make an API key that is restricted to the **Maps SDK for iOS** and to the app's bundle identifier, and save it as the only text in `~/.fuellog/google-maps.key`. Then create the iOS project again with `npx expo prebuild --platform ios --clean`. The key becomes part of the app, so the restriction is what protects it. Don't commit it or paste it anywhere. `npx expo config` prints it. Google bills nothing for maps in an iOS app [as long as they have no map ID](https://developers.google.com/maps/billing-and-pricing/sku-details/maps), but it does ask for a billing account.

1. Open FueLLog. The first time, it opens on the welcome screen. Tap **Başla** and [save your car](#use-your-own-car). The tutorial follows; go through it, or tap **Geç**. The page after it explains why the app needs your location. Tap **Devam**, allow motion access and set location access to **Always**. **Şimdi değil** skips this: fill-ups and km entries still work, but no trips are recorded. If your car was saved before this page existed, tap **İzin ver** on the card on the main screen instead: it opens that page. Hold the car name to reach **Sürüş testi**, where **Takip açık** means tracking is on. Once a car is saved and access is **Always**, tracking also starts by itself when the app opens.
2. Add the **Aracım** widget to your Home Screen. Note your car’s trip meter reading before you leave.
3. After parking, give the tracker about five minutes to detect the stop. Check the widget's update time and range before opening FueLLog (both need a saved car and a known fuel level), then compare the saved distance with the change on your trip meter.

Do this over three drives of at least 5 km, with the phone locked and the app in the background, and note the battery level before and after each. Don't swipe the app away, and leave the phone still for 10 minutes after parking. It passes if all three trips are recorded, each distance is within 5% of the trip meter, and the widget updates by itself within 7 minutes of parking.

### Use your own car

Until a car is saved, the app opens on the welcome screen: black, with the star, one sentence and **Başla**, which leads to setup. To reach **Sürüş testi** without a car, hold the star. Setup asks for the model, the year, the engine and the colour, and then shows the name, tank size and consumption it filled in. Where the model has no photo it asks for the body type, and **Aracımı bulamadım** leads straight to the fields. You can also set the fuel level from your car's gauge, or leave it out. While it is unknown, the main screen says so and shows no range. Tap **Seviyeyi gir** to enter it later, or **Yakıt ekle → Düzelt** to correct it, or add a full fill-up, which makes it known.

After the first car is saved, a tutorial tells one story with your car and made-up fuel, marked **Örnek**: hold the button to drive from sunset into the night up to a petrol station while the range drops, hold it again until the tank is full, and see the car and its range move into the widget on a home screen, with how to add it. Nothing there is saved. **Geç** skips it. It doesn't open by itself again, also not when the app was closed halfway, and not for a second car, a removed car that is brought back, or a driver who has removed cars before.

Once a car is saved, the app opens on the main screen, after a two-second opening: the whole phone is the tank, fills to the fuel level and turns into the tank bar. A tap skips it, and with Reduce Motion the star only stands and fades. It plays again when you come back after at least 10 minutes away, but not over another page or an open form, and not when you tap a station question's notification. **Vazgeç** on the car form, or the back arrow on setup's first step, returns to the page before it. If the saved data can't be read, it says so and offers **Tekrar dene**. Hold the car name to reach **Sürüş testi**, where **Araç bilgileri** changes the car and keeps its history. **Ayarlar → Nasıl çalışır?** opens the tutorial again, with the car that is open then; **Kapat** and **Tamam** lead back to the main screen. Cars added later go through setup too.

**Ayarlar → Görünüm** sets the app to light (**Açık**), dark (**Koyu**) or the same as the phone (**Telefonla aynı**, the default).

**Ayarlar → Dil** sets the app's language: **Türkçe**, **English**, or the same as the phone (the default), which means Turkish on a Turkish phone and English on any other. The screens, the notifications, the widgets and the drive card follow it. What iOS shows itself, such as the permission questions and the names in the widget gallery, follows the phone.

The bar at the bottom leads to the main screen, **Yolculuklar**, **Araçlarım** and **Ayarlar**. **Araçlarım** lists the cars with their photos; a tap on one opens its page, with its form, tyre pressures, papers and the audio system it is recognised by. Tapping the car's name also offers to rename or edit it. With several cars, a drive in one that isn't recognised goes to the car on the main screen, and the app asks which car it was, on **Araçlarım** and **Yolculuklar** and in a notification. While the phone stays connected to a paired car, a trip goes on through its stops, for up to 3 hours each. Without a paired car it ends after 5 minutes. Stops of 3 minutes or more are marked on the trip’s map. iOS notices a drive only after some hundred metres. To record from the start, add an automation in Apple’s Shortcuts for each car: **Bluetooth** or **CarPlay** → **Connects** → **Run Immediately** → **Sürüş kaydını başlat**, with the car chosen. **Ayarlar → Takip günlüğü** tells what tracking did and why a drive was not kept.

With more than one car, swipe the car image to open the next or previous one, or tap the car's name for the list. Each change you make is felt as a tick, and a drawn car's views then change with the dots only.

Tapping the widget opens the main screen with the car that widget shows, also when the app was left on another page. An open entry form stays, and keeps its car until you close it. Setup or a car form with typed or chosen values, and the tutorial, ignore the tap. Without a car the widget asks you to add one and a tap on it opens the welcome screen, and while the fuel level is unknown it says so instead of showing numbers. “Konum kapalı” (never asked, location services off, or access refused) or “Konum sınırlı” (only “While Using”, or Precise Location off) stands in place of the update time; motion access off doesn't change it. While you keep tracking switched off, “Takip kapalı” stands there instead. iOS doesn't start the app when a permission changes, so the widget can show the change only after the app runs again.

After the first fill-up you type yourself, the app asks whether it may send station questions as notifications. **Evet** opens the iOS permission window. After **Hayır**, or a refusal in iOS, questions appear only as cards and the app doesn't ask again. Tapping a notification opens the fill-up form with the time of the stop.

Entries are saved on the phone. Fill-ups, odometer readings and level readings can be changed or deleted in **Kayıt geçmişi**, and fill-ups also on the fuel page.

### Sync shared cars

Shared cars sync through a Firebase project on its free Spark plan, which needs no payment card and no paid Apple account. Create it once at [console.firebase.google.com](https://console.firebase.google.com):

1. Create a project. Google Analytics isn't needed.
2. **Authentication → Sign-in method → Anonymous**: enable it. Leave the automatic clean-up of anonymous accounts off: a phone whose account it deletes loses its shared cars.
3. **Realtime Database → Create database**, in Belgium (`europe-west1`) and in locked mode. Then replace what is under **Rules** with [database.rules.json](firebase/database.rules.json) and publish it.
4. **Project settings → Your apps → iOS**: add an app with the bundle identifier of the build. Save the `GoogleService-Info.plist` it offers in `~/.fuellog/`. The database has to exist before, or the file lacks its address.

Build the app again after that. Every phone needs a build with the same project. The records are encrypted on the phones, and the key only travels in the invitation, or locked for the phone that was let in. After a change to the rules, publish them again. The marks of police checks on the driver map use the same project, and don't work until its rules have `reports`, `reporters` and `votes`. To try the rules and the sync on Firebase's emulator, see [sync.test.ts](app/src/sharedCar/sync.test.ts).

### Share the history

Open **Sürüş testi → Ayarlar → Verileri paylaş** and choose **Konumsuz paylaş** or **Konumlarla paylaş**. The second shows where the car has been, including home and work, so the app warns first. The file is JSON with the car, trips, fill-ups, odometer and level readings, which the fuel engine can be run on; with locations it also has the GPS points. Station questions are never in it. The page is a plain one until the settings screen (#17) replaces it. Never attach an export with locations to an issue.

### Delete all data

Open **Sürüş testi → Ayarlar → Tüm verileri sil** and confirm with **Sil**. This can't be undone. Tracking stops first. Then the car, trips, positions, entries, station questions, notifications, left-behind export files and what the widget showed are removed, and the app opens the welcome screen. If a part fails, the app says that deleting didn't finish; delete again. If tracking can't be stopped, nothing is deleted. After a new car is saved, tracking starts again if access is still **Always**, because an app can't take iOS permissions back.

The app's own database and the location library's two databases are compacted, and the positions and distance driven that the library keeps in the app's settings are removed, so no old position stays in the app's files. Copies outside the app, such as an earlier iPhone backup or a file you shared, stay.

### Preview the main screen

Rebuild the iOS development app after installing dependencies so it includes `react-native-svg`, `expo-notifications`, `expo-haptics`, `expo-splash-screen` (the black launch screen) and the app's own `location-traces` and `car-paint` modules. Without `car-paint` the cars are still painted, but slowly. Open **Sürüş testi → Ana ekranı dene** (with a saved car, hold the car name first) and select **Normal**, **Az yakıt**, **Dolu depo** or **Yeni araç** (a car with no entries, so its fuel level is unknown). The preview follows the system theme and Reduce Motion setting. Hold the car name to exit.

Swipe the car or tap the dots to switch views. The second view mirrors the first and the third zooms in. Touching the tank bar makes bubbles rise from the fuel and its surface wave gently, without changing the estimate.

Tap **Tahmini menzil** for the range span, **Tümü** for trips, or **Yakıt ekle** and **Km gir** to try sample entries. Both forms use the save time by default. Tap **Şimdi · Değiştir** to enter a past local date and time. For a backdated odometer reading the distance must fall between its neighbouring readings. On **Yakıt**, scroll through the fill-ups to reach both entry buttons. Both screens show what the fuel engine calculates from the history, and every entry or excluded trip recalculates it. The preview's history is a sample kept in memory. Changes last until you leave the preview. No sample entries are written to the drive database.

### Preview the trips screen

In a development build, open **Sürüş testi → Yolculukları dene**. Tap a trip to see its distance, duration, average speed and estimated fuel use. Choose **Bu benim aracım değil** to exclude it, then reopen **Başka araç** and select **Bu benim aracım** to undo. **Boş listeyi göster** previews the empty state.

The preview uses sample trips and follows the system theme. Pressing the back arrow discards the preview changes. Recorded drives stay untouched.

### What counts as a drive?

FueLLog uses motion events to start and stop recording. A position marked as moving also starts it, in case the start event was missed. It ignores GPS readings with more than 50 metres of reported uncertainty and trims slow movement at either end of the trip. A drive must cover at least **500 metres** and include **three readings at 7 m/s** (about 25 km/h) **or faster**. Very short drives and slow traffic can fall below those thresholds. iOS wakes the app only some hundred metres into a drive, so the straight line from where the same car was parked, up to 2 km, is added as an estimated start; the trip's details say so.

The app stores GPS points and trip summaries in SQLite. The widget receives the car's name and body type, the fuel level, the range, the update time or the location warning, and copies of the car pictures, never positions.

### Explore the code

FueLLog uses React Native, Expo, and TypeScript.

| Source | Responsibility |
| --- | --- |
| [Tracker](app/src/tracking/tracker.ts) | Handles background location and motion events, and keeps what stops tracking from working |
| [Location problem](app/src/tracking/locationProblem.ts) | Turns what iOS reports into the one problem to show |
| [Recorder](app/src/tracking/recorder.ts) and [store](app/src/tracking/store.ts) | Save points and recover unfinished drives after a relaunch |
| [Storage](app/src/db/history.ts) and [its rules](app/src/db/rules.ts) | Keep the car, fill-ups, odometer and level readings on the phone, and refuse invalid entries |
| [Trip calculations](app/src/tracking/trip.ts) | Filter GPS points and calculate distance and moving speed |
| [Fuel engine](packages/fuel-engine/src/estimate.ts) | Calculates the fuel left and the range from trips, fill-ups, odometer and level readings, and learns the car's consumption |
| [Fuel state](app/src/fuel/fuelState.ts) and [history source](app/src/fuel/historySource.ts) | Run the engine for the screens, and define where the history comes from: [the phone's storage](app/src/fuel/storedSource.ts), or memory for the previews |
| [Car data](packages/car-data/src/details.ts) | Gives the tank size and a realistic consumption for a car from the [researched list](data/turkish-cars.csv) |
| [Nearest station](app/src/stations/nearestStation.ts) | Finds the closest petrol station in the bundled list for Cyprus, without a connection, for the station questions. `npm run stations -w app` refreshes the list, and [the script](app/scripts/stations.mjs) sets the area |
| [Station questions](app/src/stations/stationQuestions.ts) and [station stop](app/src/stations/stationStop.ts) | Notice a stop at a petrol station from the recorded points, and keep the question until the driver answers it or no answer is needed. [All distances and times](app/src/stations/limits.ts) are in one file |
| [Export](app/src/export/exportData.ts) and [its file](app/src/export/exportFile.ts) | Say what the shared file holds, hand it to the share sheet and delete it |
| [Shared car](app/src/sharedCar/merge.ts) and [its file](app/src/sharedCar/carFile.ts) | Say what another driver's phone gets of a car, check such a file, and bring the entries of both phones together |
| [Reports](app/src/reports/watch.ts) and [the driver map](app/src/driverMap/driverMap.ts) | Mark police checks for others, warn a driver who comes near, and show what is around the car |
| [Sync](app/src/sharedCar/sync.ts) and [its rules](firebase/database.rules.json) | Invite, accept, remove and leave, and carry the encrypted file between the phones. The rules decide who may read or write what |
| [Doors](app/src/sharedCar/doors.ts) and [their questions](app/src/sharedCar/doorQuestions.ts) | Let phones that know a car by the same Bluetooth address find each other, and send an invitation only after a driver's yes |
| [Deleting all data](app/src/deleteAllData.ts) | Stops tracking, then removes the driver's data everywhere the app keeps it |
| [Location traces](app/modules/location-traces/ios/LocationTracesModule.swift) | A small native module that compacts the location library's databases with iOS's own SQLite and removes the positions and distance it keeps in the settings |
| [Car paint](app/modules/car-paint/ios/CarPhoto.swift) | A small native module that paints the car photos without holding up the screen |
| [Station notifications](app/src/stations/notifications.ts) | Show a station question in a notification and report a tap on it. Also runs every notification task one at a time |
| [Due dates](app/src/due) | The seyrüsefer and insurance dates of each car, their card and their notifications |
| [Drive test](app/src/driveTest.ts) | Connects the tracker to storage and station questions |
| [Widget updates](app/src/widget/updateWidget.ts) and [content](app/src/widget/widgetContent.ts) | Send the widget what it shows after every change to the history or to the location warning. Every text is calculated in the app. The widget only has its own copy of the request to add a car, for before anything was sent |
| [Widget](app/src/widget/FuelWidget.tsx) and [its pictures](app/src/widget/pictures.ts) | Lay out the widget and copy the car pictures to where it can read them. [A script](app/scripts/widget-cars.mjs) makes the small, coloured copies from the main screen's pictures |

### Privacy policy

The policy is in [Turkish](site/privacy/index.html) and [English](site/privacy/en/index.html), and **Ayarlar → Gizlilik politikası** opens it in the app's language. A merge to `main` that changes `site/` publishes the pages with [GitHub Pages](.github/workflows/pages.yml), once a repository owner has chosen **GitHub Actions** under **Settings → Pages**. Publishing stops while a `{{...}}` placeholder is left in them.

A change in what the app sends must change both pages, the privacy manifest in [app.json](app/app.json) (`ios.privacyManifests`) and `docs/app-store-privacy.md`.

### Run the checks

From the repository root, after `npm ci`, run the same checks as [GitHub Actions](.github/workflows/ci.yml). They run together and report every failure.

```sh
npm run check
```

Name checks to run only those, such as `npm run check -- typecheck test`.

A change to Swift, a plugin or a native dependency also has to compile. This needs a Mac with Xcode and CocoaPods, takes several minutes and runs on GitHub [for such changes only](.github/workflows/ios.yml).

```sh
npm run check:ios
```
