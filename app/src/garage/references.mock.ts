import { readFileSync } from 'node:fs';
import { vi } from 'vitest';

// Only Metro can bundle a picture, so the tests read it from its folder.
vi.mock('./references', () => ({
  bundledPhoto: async (id: string) =>
    readFileSync(new URL(`./references/${id}.png`, import.meta.url), 'base64'),
}));
// The phone's painter is written in Swift.
vi.mock('../../modules/car-paint', () => ({ carPaint: null }));
