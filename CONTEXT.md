# Benzin

Benzin estimates the fuel left in a car, and how far it can still go, without connecting to the car.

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
