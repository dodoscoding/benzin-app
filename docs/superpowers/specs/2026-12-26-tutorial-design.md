# Tutorial redesign

Status: agreed in a design interview, except the point under "Open". Not implemented yet. The terms are defined in [CONTEXT.md](../../../CONTEXT.md).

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
- "Geç" is always there, and is "Kapat" when the tutorial was opened again. Both skip only the tutorial: on the first run the location explanation still follows.
- Every step can be done with VoiceOver. With Reduce Motion the scene changes without movement.

## Open

- What "Sonraki" does before the step was tried. Proposed: it always works, and the scene finishes the step by itself, so the next one starts from the right fuel level.

## To check while building

- The words iOS uses in Turkish for adding a widget.
- A real iPhone: dragging, holding, haptics and the change into the widget.
