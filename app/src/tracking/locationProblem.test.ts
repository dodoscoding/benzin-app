import { describe, expect, it } from 'vitest';
import { locationProblem } from './locationProblem';

/** Everything as tracking needs it: "Always", Precise Location on, motion access allowed. */
const fine = { status: 3, accuracy: 0, enabled: true, motionRefused: false };

describe('locationProblem', () => {
  it('finds nothing when all is allowed', () => {
    expect(locationProblem(fine)).toBeNull();
  });

  it.each([
    ['neverAsked', { status: 0 }],
    ['servicesOff', { status: 2, enabled: false }],
    ['refused', { status: 2 }],
    ['refused', { status: 1 }], // restricted, as by Screen Time
    ['whileUsing', { status: 4 }],
    ['reducedAccuracy', { accuracy: 1 }],
    ['motionOff', { motionRefused: true }],
  ] as const)('finds %s', (problem, facts) => {
    expect(locationProblem({ ...fine, ...facts })).toBe(problem);
  });

  it.each([
    ['neverAsked', { status: 0, enabled: false }],
    ['servicesOff', { status: 4, enabled: false }],
    ['refused', { status: 2, accuracy: 1 }],
    ['whileUsing', { status: 4, accuracy: 1 }],
    ['reducedAccuracy', { accuracy: 1, motionRefused: true }],
  ] as const)('shows %s first when two things are wrong', (problem, facts) => {
    expect(locationProblem({ ...fine, ...facts })).toBe(problem);
  });
});
