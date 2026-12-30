import { requireOptionalNativeModule } from 'expo';

/** `address` is Apple's own line, which can repeat the name. */
export type FoundPlace = { name: string; address: string; latitude: number; longitude: number };

/**
 * Apple's search for addresses and businesses, which needs no key and costs nothing. It sends the text
 * and the area to Apple. An empty list when Apple finds nothing, and it rejects when it can't be
 * reached. Undefined where the app was built without it.
 */
export const placeSearch = requireOptionalNativeModule<{
  /** Looks first around the point, `degrees` of latitude and longitude wide. */
  search(text: string, latitude: number, longitude: number, degrees: number): Promise<FoundPlace[]>;
}>('PlaceSearch');
