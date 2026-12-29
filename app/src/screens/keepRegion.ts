/** A part of the world as a map takes and tells it. */
export type Region = {
  latitude: number;
  longitude: number;
  latitudeDelta: number;
  longitudeDelta: number;
};

/** Whether a map shows a region. Apple's keeps a small margin, so it never fits exactly. */
export function shows(seen: Region, wanted: Region) {
  const zoom = Math.max(
    seen.latitudeDelta / wanted.latitudeDelta,
    seen.longitudeDelta / wanted.longitudeDelta,
  );
  return (
    zoom > 0.7 &&
    zoom < 1.5 &&
    Math.abs(seen.latitude - wanted.latitude) < wanted.latitudeDelta / 4 &&
    Math.abs(seen.longitude - wanted.longitude) < wanted.longitudeDelta / 4
  );
}

/** Enough for a map that is late, and an end for one that can't show the region. */
const TRIES = 4;

/**
 * Keeps a map that nobody can move on its region: takes what the map shows, and gives the region where
 * it has to be told again. Apple's map takes a region before it has a size, and then seems to grow with
 * the scale of that moment: a trip of 2 km came out as a dot between Cyprus and Damascus.
 */
export function keepRegion(wanted: Region) {
  let left = TRIES;
  return (seen: Region) => {
    if (shows(seen, wanted)) left = TRIES;
    else if (left-- > 0) return wanted;
    return null;
  };
}
