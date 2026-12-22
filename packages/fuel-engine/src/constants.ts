// Starting values, to be tuned with real drives (#18).

/** Average moving speed from which a trip is a highway trip. */
export const HIGHWAY_KMH = 60;

/** Starting consumption as a share of the entered average. */
export const CITY_SHARE = 1.2;
export const HIGHWAY_SHARE = 0.85;

/** City share of the distance when there are no trips to go by. It gives exactly the entered average. */
export const DEFAULT_CITY_MIX = 3 / 7;

/** How much longer than the odometer shows the trips may be: this share of their distance... */
export const EXCESS_SHARE = 0.03;
/** ...and at least this many km. */
export const EXCESS_KM = 2;
/** A millimetre, so that rounding in sums of km never decides a limit. */
export const ROUNDING_KM = 1e-6;
