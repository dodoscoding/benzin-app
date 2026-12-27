# First setup redesign

Status: implemented, still to be tried on an iPhone. The terms are defined in [CONTEXT.md](../../../CONTEXT.md).

## Goal

The driver finds their car once, checks it and saves it. Everything that can be looked up is filled in. The saved car then appears on the main screen with the right photo, without a loading step.

## Where it applies

The first car, and every car added later ("Araç ekle"). The page for editing a saved car stays as it is, apart from the colour picker. The order after saving doesn't change: the tutorial for a first car, the location explanation if needed, then the main screen.

## The five steps

One question per screen, with a back arrow and a five-part progress bar. From step 2 on the car stands on its stage: a band as wide as the screen, tinted with the car's colour, with the floor under its wheels.

| Step | Title | What it asks |
| --- | --- | --- |
| 1 | Aracın hangisi? | Search by make and model. While the search is empty, twelve makes that are common in Cyprus are shown with logo and name. Tapping one searches for it, and back returns to the makes. "Aracımı bulamadım" is always there. |
| 2 | Kaç model? | The year, newest first. Any photo of the model is shown until the year is known. |
| 3 | Motoru hangisi? | The engine. First comes "Motorumu bilmiyorum". With more than six engines there are filters: Benzin or Dizel, Manuel or Otomatik. Skipped when there is no fuel data for that model and year. |
| 4 | Hangi renk? | Seven colours and "Başka ton". With a drawing instead of a photo the title is "Aracın böyle görünecek" and the body type is asked. |
| 5 | Son bir bakış | Name, tank size, consumption and fuel level. All but the level are filled in. The level can be skipped. Once it is set, the range is shown at once. |

- "Aracımı bulamadım" goes straight to step 5, titled "Aracını anlat", which then also asks the body type. Back leads to step 1.
- Back never loses an answer. Choosing another model clears the year, engine and fuel values. Choosing another year clears the engine and fuel values. A name the driver typed is always kept.
- A driver who removed every car still finds "aracını geri getir" on step 1.

## Colour

Each step takes its colour, the tone, from the car. On step 1 it is the colour of the make that all found models share, or the accent colour. Later it is the paint of the photo once it is shown, and the make's colour while the car is drawn. A drawn car of another make has a neutral grey blue.

- A glow in the tone lies behind the screen from the top edge to 45% of its height. It stays while the page scrolls. The stage's band starts clear and deepens towards the floor. The filled parts of the progress bar are in the accent colour.
- Make tiles and the badges of search results are tinted with the make's colour, which differs for every make. In the dark theme its logo is mixed with white.
- Year chips are tinted in the tone, the newest most. Engine rows have a drop for their fuel: petrol orange, diesel blue, hybrid green.
- Muted text and links keep a contrast of 4.5 over the glow with every make colour and any paint, which limits the glow's opacity. The opacities are in `app/src/setup/tone.ts`, and its tests check them.

## Finding a car

- A search result is a model, such as "Volkswagen Golf", not a trim or an engine.
- Fully electric cars are not offered, because the app only estimates fuel.
- A car sold under a Japanese name uses the fuel data of the same car's other name: Vitz is Yaris, March is Micra, Demio is Mazda 2, Fit is Jazz, Vezel is HR-V. The result says so, and either name finds it. This is a stopgap until there is real data for these models.
- "Motorumu bilmiyorum" fills in the median tank size and the median consumption of the model's engines in that year, and says that they are an estimate.
- Engines that would read the same are listed once.

## The right photo

- A photo is used by itself only when its year is at most 3 years from the car's year. Among several photos of a model, the nearest year wins. The chosen engine's own label can point to a nearer one, such as the E90.
- Otherwise the drawing for the body type is shown, with "<year> modelinin fotoğrafını kullan". That can be undone with "Çizime dön".
- The painted photo is stored when the car is saved, so the main screen shows it at once.
- When a photo can't be loaded, the drawing takes its place in setup and on the main screen, and the photo is tried again the next time.
- Searching never requests a photo. The logos on step 1 are part of the app.

## Colour picker

- It replaces the HEX field, also in the garage. Saved colours keep working.
- From top to bottom: the car, then a swatch beside a square for saturation and brightness, then a hue slider. "Vazgeç" restores the earlier colour.
- The swatch follows the finger. The car is painted when the finger lifts, because painting takes the JS thread. The earlier picture stays until the new one is ready.
- The square and the slider can both be adjusted with VoiceOver.
