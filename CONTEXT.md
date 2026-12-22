# Benzin

Benzin estimates the fuel left in a car, and how far it can still go, without connecting to the car.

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
The first screen, led by the car and its tank bar. The range sits below them.
_Avoid_: Garage, home, dashboard

**Tank bar**:
The horizontal bar of liquid that shows how full the tank is, with the litres left and the litres empty. Touching it moves the liquid but never changes the fuel level.
_Avoid_: Progress bar, slider, fuel gauge (the dial is on the fuel page)

**Fuel page**:
The page with the fuel dial and everything behind the estimate, opened by tapping the range on the main screen.
_Avoid_: Range view, menzil screen, variant B

**Car image**:
The picture that stands for the user's car. The goal is a picture of their exact model.
_Avoid_: Avatar, vehicle photo

**Body type**:
The car's general shape (sedan, hatchback or SUV). It provides the car image when there is no picture of the exact model.
_Avoid_: Category, segment, class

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
