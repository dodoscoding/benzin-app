// Rewrites src/versions.ts from data/turkish-cars.csv. Needs Node.js 24, which runs TypeScript.
import { readFileSync, writeFileSync } from 'node:fs';
import { versionsFile } from './versionsFile.ts';

const csv = readFileSync(new URL('../../../data/turkish-cars.csv', import.meta.url), 'utf8');
writeFileSync(new URL('../src/versions.ts', import.meta.url), versionsFile(csv));
