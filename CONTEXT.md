# FueLLog

FueLLog estimates the fuel left in a car, and how far it can still go, without connecting to the car.

## Car images for version one

The three transparent PNGs were generated for FueLLog with OpenAI ImageGen. Bundling them with the app keeps them available offline without a model catalogue.

| Sedan | Hatchback | SUV |
| --- | --- | --- |
| ![Sedan](app/src/screens/cars/sedan.png) | ![Hatchback](app/src/screens/cars/hatchback.png) | ![SUV](app/src/screens/cars/suv.png) |

## Road scenes

The rainy, snowy, sunset and night roads behind the car are drawn by our own code in `app/scripts/scenes`, so no picture rights are involved. `npm run scenes -w app` draws them again. They use the camera of the garage photos, which were all taken from nearly the same place, and a second set seen from the side goes with the three drawn cars. `npm run widget-scenes -w app` cuts the widget's roads out of them. The widgets show the road chosen on the main screen.

## Texts

The Turkish text stands in the code and is the key to its English in `app/src/i18n/en.ts`: `t('Yakıt ekle')`. A key without English doesn't compile, and a test finds Turkish texts that skip `t`. Lists outside a function keep the plain Turkish text and call `t` when it is shown, so that a change of language reaches them. A new language is another file like `en.ts`, its code in `i18n/index.ts` and `i18n/choice.ts`, and `app/languages` for what iOS shows.

## Language

**Range** (Menzil):
The estimated distance the car can still drive on its remaining fuel. It is an estimate, so it is written rounded, as "~470 km".
_Avoid_: Remaining km, distance left

**Span**:
The lowest and highest range the estimate allows, such as "436–508 km". It covers doubt about both the fuel in the tank and the consumption, and is shown only on the fuel page.
_Avoid_: Range (that is the single estimate), confidence range

**Low fuel**:
A range below 100 km. It is judged by distance, never by tank percentage.
_Avoid_: Reserve, empty

**Main screen**:
The first screen once a car is saved. The car and its tank bar appear above the range.
_Avoid_: Garage, home, dashboard

**Opening** (Açılış):
The brief branded moment that repeats when the driver opens the app after being away for a while. Liquid rises to the car's own fuel level and becomes the tank bar. It leads on by itself and asks nothing.
_Avoid_: Front page, welcome screen (that is shown while no car is saved), loading screen

**Welcome screen** (Karşılama):
The first screen while no car is saved: at every start until one is, and again after all data was deleted.
_Avoid_: Front page, home, landing page, main screen

**Setup** (Kurulum):
The questions, one at a time, that lead to a saved car: the first one and every car added later. Changing a saved car is not setup.
_Avoid_: Wizard, car form, onboarding (that is the whole way from the welcome screen to the main screen)

**Tutorial** (Nasıl çalışır?):
The one short story that shows why the range changes: the driver drives the car, fills it up and sees the range on the widget. It follows the first saved car, and can be opened again at any time.
_Avoid_: Help, guide, onboarding (that is the whole way from the welcome screen to the main screen)

**Example fuel** (Örnek):
The made-up fuel level in the tutorial, always half a tank at the start. The car is the driver's own, but the fuel and range are marked as an example and never change the driver's own numbers.
_Avoid_: Example car, demo data, sample car

**Tank bar**:
The horizontal bar of liquid that shows how full the tank is, with the litres left and the litres empty. Touching it makes bubbles rise from its fuel and the surface wave gently, never changing the fuel level. It looks the same as the tank in the fuel form, which can be pulled.
_Avoid_: Progress bar, slider, fuel gauge (the dial is on the fuel page)

**Fuel page**:
The page with the fuel dial and everything behind the estimate, opened by tapping the range on the main screen.
_Avoid_: Range view, menzil screen, variant B

**Fuel dial**:
The round gauge on the fuel page. It shows the range, the fuel level and the fuel margin, with a mark at the estimated level.
_Avoid_: Tank bar (that is on the main screen), speedometer

**Fuel margin**:
The lowest and highest fuel level the estimate allows. It covers doubt about the fuel in the tank only, so it is not the span.
_Avoid_: Span (that is in km and also covers consumption), error, tolerance

**Car image**:
The picture that stands for the user's car: a photo of its model where there is one, and else the drawing of its body type.
_Avoid_: Avatar, vehicle photo

**Photo**:
A car image of the driver's model, in the driver's colour. It may be of another year, and by itself only of a near one.
_Avoid_: Garage image, render

**Drawing** (Çizim):
The general side view of a body type, which stands where there is no photo.
_Avoid_: Placeholder, generic photo

**Scene** (Tema):
The road behind the car on the main screen, chosen by the driver: sunny, sunrise, sunset, cloudy, fog, rain, snow, night or none ("Sade"). With "Havaya göre" it follows the weather where the driver is and the time of day, or only the time of day without weather. The widgets then ask for the weather themselves, so they follow it while the app is closed. An overcast night only comes that way.
_Avoid_: Wallpaper, skin, dark mode (that is "Görünüm" in Ayarlar)

**Changing the car** (Araç değiştirme):
The driver opens another of their cars on the main screen, by swiping the car image or from the list under the car's name. The app may also do it by itself, as when the phone connects to a car.
_Avoid_: Changing the view (that shows the same car), car selection

**View** (Görünüm):
How a drawn car is shown: from the left, from the right or as the close-up.
_Avoid_: Page, slide, angle

**Close-up** (Yakından görünüm):
The enlarged car image on the main screen. The rear runs off the screen, but the roof and wheels are never cut.
_Avoid_: Zoom, crop

**Body type**:
The car's general shape. It is guessed from the model, and the driver is asked where the car is drawn or not in the list. It determines the drawing on the main screen and widgets.
_Avoid_: Category, segment, class

**Tracking**:
The automatic recording of trips. It is "off" when it is switched off, iOS never asked, location services are off or access is refused, and "limited" when iOS allows too little for it to be reliable. Precise Location off counts as "limited", although no trip is recorded then: the card says so. It is "paused" while the driver keeps it switched off: the main screen says so beside the range, and the widgets in place of the update time.
_Avoid_: GPS, location service

**Popup**:
The short coloured card at the top of the screen that tells the driver how something they did ended: success, info, warning or error. It asks nothing and may offer one button. A mistyped value is told beside its field instead.
_Avoid_: Notification (that comes from iOS, outside the app), alert, dialog (that is a question), toast

**Due date** (Seyrüsefer / Sigorta):
The last valid day of a car's road licence (seyrüsefer, Northern Cyprus) or insurance, as the driver entered it.
_Avoid_: Expiry, renewal date, deadline

**Shared car** (Paylaşılan araba):
A car that is on more than one phone, under one permanent id (`uid`). The file that brings it holds the car, its entries and the times and distances of its trips, never a route or an own place. Its **owner** (Sahibi) invites the others, one invitation (Davet) for each, and can remove them. Bluetooth only tells which car the phone is in, and shows nobody anything.
_Avoid_: Export (that is the driver's whole history), account (nobody signs in)

**Door** (`doors.ts`):
Where phones that paired the same Bluetooth address find each other, under a hash of it. The later one **asks** (İzin iste), a driver who was there before says yes or no, and a yes carries the invitation, locked for the phone that asked. The **car code** (Araba kodu) is the start of that hash, for checking by eye that two phones see the same address.

### Fuel history

**City trip / Highway trip** (Şehir içi / Şehir dışı):
The two kinds of trip, told apart by average moving speed. Each kind has its own consumption.
_Avoid_: Urban, motorway, mixed trip

**Not my car** (Başka araç):
A trip the phone recorded in a different car. It never affects the estimate.
_Avoid_: Ignored trip, deleted trip

**Full fill-up** (Depo doldu):
Fuel added until the tank is full, so the fuel level is known afterwards.
_Avoid_: Refill, top-up

**Partial fill-up** (Kısmi alım):
Fuel added without filling the tank. It raises the fuel level but does not confirm it.
_Avoid_: Top-up

**Station stop**:
A stop at a petrol station of the bundled list, or one the driver added, during a car trip: at least 3 minutes, or 100 seconds standing right at the pump. A shorter stop is not one.
_Avoid_: Visit, station visit

**Station question** (Yakıt aldın mı?):
The open question about one station stop: did the driver buy fuel? It waits as a card and is deleted when it closes.
_Avoid_: Reminder, prompt, notification (that is only one way to ask it)

**Own place** (Ev, İş, Okul):
A place the driver named, such as home, work, school, a petrol station missing from the list, or one with a name of its own. It belongs to the driver, not to a car. The app saves home, work and school by itself where the trips leave no doubt, and otherwise asks. The driver can put one anywhere: where they are now, where they stopped, found by address, or under the pin of a map. What the driver named or deleted always stands. It stays on the phone, and only the text of a search goes to Apple.
_Avoid_: Town (that names the ends of other trips), geofence, favourite

**Driver map** (Harita):
The map as large as the screen with everything a driver looks for around them: petrol stations, garages and tyre shops, public car parks, their own places and where they left the car. It opens from the tab bar and has none itself.
_Avoid_: Trip map (that shows the road of a trip), radar

**Report** (Polis gördüm):
A checkpoint (Çevirme) or speed check (Hız kontrolü) that a driver marked where they were. Everyone who turned reports on sees it, and nobody sees who marked it. A checkpoint stands for two hours and a speed check for one, counted from the last driver who confirmed it. Two who say it is gone end it.
_Avoid_: Radar, alert, pin

**Driving view**:
The driver map while the car drives: tilted, turning with the car, with the speed and the nearest station. It opens and closes by itself.
_Avoid_: Navigation (it shows no way)

**Layer** (Haritada göster):
One kind of thing on the driver map, which can be switched off. Garages and car parks show only from close up.
_Avoid_: Filter, category

**Typical values** (Tipik değerler):
The middle tank size and consumption of a model's engines in one year, for a driver who doesn't know the engine.
_Avoid_: Average (that is the entered average), default values

**Level reading**:
The fuel level the user reads from the car's own gauge and enters.
_Avoid_: Gauge reading, calibration

**Odometer reading**:
The car's total km as entered by the user.
_Avoid_: Mileage, km entry

**Missing km**:
Distance the odometer shows but the recorded trips do not.
_Avoid_: Lost trip, untracked distance

**Entered average**:
The consumption the user gives during setup, used until the app has learned the car's own.
_Avoid_: Default consumption, factory consumption

**Learning interval**:
The stretch between two full fill-ups that is used to learn consumption. It continues past a full fill-up when too little fuel was used to learn from.
_Avoid_: Cycle, period

**Correction** (Düzeltme):
An entry that checks the estimate against the real car: a full fill-up, a level reading or an accepted odometer reading. A partial fill-up is not one.
_Avoid_: Update, sync

**Export** (Verileri paylaş):
The file with the driver's whole history, with or without GPS points. It never holds a station question.
_Avoid_: Backup (it can't be imported), report
