/** Why trips can't be recorded properly. The order is that of the spec's table. */
export type LocationProblem =
  | 'neverAsked'
  | 'servicesOff'
  | 'refused'
  | 'whileUsing'
  | 'reducedAccuracy'
  | 'motionOff';

/** What iOS reports, with the library's numbers for `status` and `accuracy`. */
export type LocationFacts = {
  status: number;
  accuracy: number;
  /** Location services of the whole phone. */
  enabled: boolean;
  /** True only when motion access is certainly refused. */
  motionRefused: boolean;
};

// The library's AuthorizationStatus and AccuracyAuthorization, repeated to keep this file pure.
const NOT_DETERMINED = 0;
const RESTRICTED = 1;
const DENIED = 2;
const WHEN_IN_USE = 4;
const REDUCED = 1;

/**
 * The one problem to show, or null. "Not determined" is also what iOS reports on the launch after
 * "Allow Once" and after "Ask Next Time": it will really ask again, so the same button fits.
 */
export function locationProblem({
  status,
  accuracy,
  enabled,
  motionRefused,
}: LocationFacts): LocationProblem | null {
  if (status === NOT_DETERMINED) return 'neverAsked';
  if (!enabled) return 'servicesOff';
  if (status === DENIED || status === RESTRICTED) return 'refused';
  if (status === WHEN_IN_USE) return 'whileUsing';
  if (accuracy === REDUCED) return 'reducedAccuracy';
  return motionRefused ? 'motionOff' : null;
}

/** Whether trips are recorded with this problem, in the glossary's words for tracking. */
export function trackingLevel(problem: LocationProblem | null): 'off' | 'limited' | 'on' {
  if (problem === 'neverAsked' || problem === 'servicesOff' || problem === 'refused') return 'off';
  return problem === 'whileUsing' || problem === 'reducedAccuracy' ? 'limited' : 'on';
}
