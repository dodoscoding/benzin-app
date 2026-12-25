# Benzin screen decisions

- **#3 · Pano.** Park a side view on the range panel. Below 100 km the entire panel turns amber and says “Yakıt az”. Only Yakıt shows the range interval. For small and medium widgets keep the numbers readable even when the image or wide type is unavailable. The widget file and font tests (#15) are still pending.
- **#4 · Vehicle selection.** [Garaj](../../../docs/garage.md) loads one front three-quarter view for the selected vehicle. Generic sedan, hatchback and SUV illustrations in `cars/` remain available for manual setup.
- **#5 · Missing states.** Setup asks for vehicle details and gauge level before explaining background location and offering to continue manually. The gear on the dashboard opens level correction, export with a location warning and confirmed deletion. Off or limited tracking shows a link to iOS Settings. Empty histories explain how to record a drive or fill-up. Invalid fields keep the entered values and show a Turkish reason. Before setup, the widget should say “Aracını eklemek için Benzin’i aç.”
- **#6 · Dates.** Both forms default to save time. Allow a local date and time in the past. Check odometer readings against both neighbours when backdating. Never accept a future time.

## Integration

In a development build open **Sürüş testi → Ekranları dene**. The preview is temporary and isolated from recorded drives. Its settings let you try the empty setup, tracking states, theme and low fuel. Export and permission prompts in the preview are simulations. Nothing is sent or erased on the phone.

The screens take data and callbacks as props. Replace the preview host with the shared navigation and theme from #7. Pass the estimate and dial from #13 to FuelScreen, and connect storage (#11) and system actions (#16) to the submit callbacks. Times are epoch milliseconds. Trips extend the existing tracker summary. Supply the complete odometer history for backdated validation. Storage remains responsible for final validation.
