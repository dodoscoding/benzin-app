# Tutorial redesign

Status: agreed in a design interview, not implemented yet. The look is A (Yol) of the [prototype](../../../app/prototype/tutorial.html): a road seen from the side. The terms are defined in [CONTEXT.md](../../../CONTEXT.md).

## Goal

After the tutorial the driver understands why the range changes: driving lowers it, filling up raises it, and it is an estimate. It should take about 20–30 seconds.

## When it is shown

- Welcome screen → car form → **tutorial** → location explanation → main screen. Today the tutorial comes before the car form.
- It opens by itself once, after the first car is saved. It doesn't open for a second car, for a removed car that is brought back, or for drivers who already have a car.
- The location explanation still appears only when access isn't "Always".
- The question mark on the main screen opens it again, with the car that is open then.
- If the app is closed halfway, the tutorial doesn't open by itself again.

## The story

One continuous scene with the driver's own car, using its picture, tank size and entered average. The fuel is made up and marked "Örnek": it always starts at half a tank. Nothing is saved.

| Step | Title | Sentence | What happens |
| --- | --- | --- | --- |
| 1 | Sen sadece sür. | Yol aldıkça menzilin azalır. | The driver drags the car to the petrol station. The range drops until a quarter of the tank is left, so the length of the road depends on the car. |
| 2 | Benzin alınca gir. | Depoyu doldurunca tahmin kesinleşir. | Holding the pump fills the tank from where step 1 ended, in 2–3 seconds. Letting go early pauses it. At full, "Seviye tahmini" becomes "Seviye kesin". |
| 3 | Çıkmadan önce bak. | Menzilin ana ekranındaki widget'ta. | The car and its range shrink into the widget on a home screen. One sentence says how to add the widget, as iOS doesn't let an app add it. |

## Moving on

- "Sonraki" leads from one step to the next. The last button is "Devam", or "Tamam" when the tutorial was opened again.
- "Sonraki" can't be pressed until the step is done: the car reached the station, or the tank is full.
- "Geç" is always there, and is "Kapat" when the tutorial was opened again. Both skip only the tutorial: on the first run the location explanation still follows.
- Every step can be done with VoiceOver. With Reduce Motion the scene changes without movement.

## The road (look A)

- From top to bottom: title and sentence, "Tahmini menzil" with the range, the road, the tank bar with the level's certainty beside it, then the hint or the pump button, and "Sonraki". Only the title, the bar and the button area change between steps 1 and 2; the road stays.
- Dragging right moves the car, and the hills and the road pass behind it, until the station comes in from the right. The car only goes forward, as driving back doesn't give fuel back. Letting go keeps it where it is.
- The car is the saved garage photo, or the drawing of the body type when there is none or it can't be loaded. The drawing's wheels turn. It faces right on the road.
- In step 3 the car and the range fly from the road to their places in the widget. The widget shows a full tank and the car's own name.

## Rules

- Every amount is a share of the tank, so any saved car works: half a tank at the start, a quarter at the station, and about 2.5 seconds from there to full.
- The range is rounded as on the main screen, and is amber under the same limit.
- Haptics are counted by share too: a frugal car with a large tank must not play hundreds.
- VoiceOver: the road is adjustable and only goes forward, in ten steps. The pump adds a quarter of the tank with each activation and says the new level and range.
- A driver who removed every car and adds one knows the app, so the tutorial isn't shown then either.
- "Başla" leads to the car form behind the rising liquid that led to the tutorial before.
- A tap on the widget doesn't interrupt the tutorial, as today.

## To check while building

- The words iOS uses in Turkish for adding a widget.
- A real iPhone: dragging, holding, haptics and the change into the widget.
