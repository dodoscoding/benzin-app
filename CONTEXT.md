# Benzin

Benzin estimates the fuel left in a car, and how far it can still go, without connecting to the car.

## Car images for version one

The three transparent PNGs were generated for Benzin with OpenAI ImageGen. Bundling them with the app keeps them available offline without a model catalogue.

| Sedan | Hatchback | SUV |
| --- | --- | --- |
| ![Sedan](app/src/screens/cars/sedan.png) | ![Hatchback](app/src/screens/cars/hatchback.png) | ![SUV](app/src/screens/cars/suv.png) |

## Language

**Range** (Menzil):
The estimated distance the car can still drive on its remaining fuel. It is an estimate, so it is written rounded, as "~470 km".
_Avoid_: Remaining km, distance left

**Span**:
The lowest and highest range the estimate allows, such as "436–508 km". It is shown only on the fuel page.
_Avoid_: Range (that is the single estimate), confidence range

**Low fuel**:
A range below 100 km. It is judged by distance, never by tank percentage.
_Avoid_: Reserve, empty

**Main screen**:
The first screen follows the [approved combined design](app/prototype/birlesik.html). The car and its tank bar appear above the range.
_Avoid_: Garage, home, dashboard

**Tank bar**:
The horizontal bar of liquid that shows how full the tank is, with the litres left and the litres empty. Touching it moves the liquid but never changes the fuel level.
_Avoid_: Progress bar, slider, fuel gauge (the dial is on the fuel page)

**Fuel page**:
The page with the fuel dial and everything behind the estimate, opened by tapping the range on the main screen.
_Avoid_: Range view, menzil screen, variant B

**Car image**:
The picture that stands for the user's car. Version one uses a side view for each body type. The longer-term goal is a picture of the exact model.
_Avoid_: Avatar, vehicle photo

**Body type**:
The car's general shape. The user chooses it during setup. It determines the car image on the main screen and widgets.
_Avoid_: Category, segment, class
