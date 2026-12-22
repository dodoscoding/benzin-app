// Starting values, to be tuned with real drives (#18).

/** Average moving speed from which a trip is a highway trip. */
export const HIGHWAY_KMH = 60;

/** Starting consumption as a share of the entered average. */
export const CITY_SHARE = 1.2;
export const HIGHWAY_SHARE = 0.85;

/** City share of the distance when there are no trips to go by; this mix uses exactly the entered average. */
export const DEFAULT_CITY_MIX = 3 / 7;

/** The range is rounded to this many km. */
export const RANGE_STEP_KM = 10;

/** The range follows the city/highway mix of this many latest trips. */
export const RECENT_TRIPS = 10;

/** Fuel is low when the rounded range is below this. */
export const LOW_FUEL_KM = 100;

/** Doubt about the level right after a level reading, as a share of the tank. */
export const LEVEL_READING_MARGIN = 0.05;

/** The same right after a full fill-up, which says more than a gauge. */
export const FULL_FILL_UP_MARGIN = 0.02;

/** Doubt about consumption, as a share of it. */
export const CONSUMPTION_DOUBT = 0.2;

/** Trips may be longer than the odometer shows by this share of their distance... */
export const EXCESS_SHARE = 0.03;
/** ...or by this many km, whichever is more. */
export const EXCESS_KM = 2;
/** A millimetre, so that rounding in sums of km never decides a limit. */
export const ROUNDING_KM = 1e-6;
