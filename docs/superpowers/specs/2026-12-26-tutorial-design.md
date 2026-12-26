# Tutorial redesign

Status: implemented. The first look, a road drawn from the side, was replaced after feedback: a garage photo looked pasted on it. The look is now A (Yolculuk) of the [second prototype](../../../app/prototype/tutorial-2.html). The terms are defined in [CONTEXT.md](../../../CONTEXT.md).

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
| 1 | Sen sadece sür. | Yol aldıkça menzilin azalır. | The driver holds the button and the car drives, from sunset into the night, up to a lit petrol station. Letting go lets it roll out. The range drops until a quarter of the tank is left, so the length of the road depends on the car. |
| 2 | Benzin alınca gir. | Depoyu doldurunca tahmin kesinleşir. | Holding the button fills the tank from where step 1 ended, in 2–3 seconds. Letting go early pauses it. At full, "Seviye tahmini" becomes "Seviye kesin". |
| 3 | Çıkmadan önce bak. | Menzilin ana ekranındaki widget'ta. | The car and its range shrink into the widget on a home screen. One sentence says how to add the widget, as iOS doesn't let an app add it. |

## Moving on

- "Sonraki" leads from one step to the next. The last button is "Devam", or "Tamam" when the tutorial was opened again.
- "Sonraki" can't be pressed until the step is done: the car reached the station, or the tank is full.
- "Geç" is always there, and is "Kapat" when the tutorial was opened again. Both skip only the tutorial: on the first run the location explanation still follows.
- Every step can be done with VoiceOver. With Reduce Motion the scene changes without movement.

## The road (look A, Yolculuk)

- The tutorial takes place in the app's own main screen: the driver's car stands on the road of the main screen's scenes, as large as there, in the scene's light. The whole tutorial is dark in both themes, as it ends at night.
- From top to bottom: title and sentence, the range in large digits that the car's roof covers a little, the car on its road, the tank bar, the litres and the level's certainty, and one button.
- The button is "Sürmek için basılı tut", then "Doldurmak için basılı tut", and turns into "Sonraki" when the step is done. A finger that is still down when it changes does nothing.
- The camera is the one of the garage photos (scripts/scenes), so whatever moves does so in the right perspective: lane dashes, the rail's posts, streaks on the tarmac and the lights of other cars. The wheels turn by the way driven.
- With the way driven, sunset fades into night, the headlights come on, street lamps pass over the car, and the station comes in from the front. For the last metres the car brakes by itself and stops at the pump.
- While the tank fills, the display of the pump counts the litres and the liquid in the bar surges. At full the headlights flash once.
- The car is the saved garage photo, or the drawing of the body type when there is none or it can't be loaded. A photo's wheels, lamps and roof are in src/garage/moving.json, measured once for each bundled photo. Most cars' photos are downloaded and aren't in it: the phone finds their wheels when it paints the photo, and their headlights are only a soft light, as their place is a guess. If the wheels can't be found with certainty, they stay still.
- Until the photo is ready the road stays empty, for at most 1.2 seconds. The car is then chosen once and doesn't change on the way.
- In step 3 the road blurs into a home screen, and the car and the range fly from the road to their places in the widget. The widget shows a full tank and the car's own name.
- The station is drawn by scripts/scenes/station.py in three layers, which pass at their own speeds.

## Rules

- Every amount is a share of the tank, so any saved car works: half a tank at the start, a quarter at the station, and about 2.5 seconds from there to full.
- The range is rounded as on the main screen, and is amber under the same limit.
- Haptics are counted by share too: a frugal car with a large tank must not play hundreds.
- VoiceOver: each activation of the button drives a quarter of the way or adds a quarter of the tank, and says the new level and range.
- Reduce Motion: the light changes with the way driven and the station fades in, but nothing moves: no dashes, posts, streaks, turning wheels or flight.
- A driver who removed every car and adds one knows the app, so the tutorial isn't shown then either.
- "Başla" leads to the car form behind the rising liquid that led to the tutorial before.
- A tap on the widget doesn't interrupt the tutorial, as today.

## To check while building

- The words iOS uses in Turkish for adding a widget.
- A real iPhone: holding, smoothness of the drive, haptics and the change into the widget.
