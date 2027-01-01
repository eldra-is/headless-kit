import { existsSync, readdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import { ROOT } from './localPackages.mjs';

const EXAMPLES = join(ROOT, 'examples');
/** The theme the kit itself is tested with, which every other theme's shared files are copies of. */
export const STARTER = join(EXAMPLES, 'starter-nuxt');
const PREFIX = 'theme-';

/** Every theme project: each folder of `examples/` with `blocks/`, the starter first. */
export function themeDirs(examples = EXAMPLES) {
  return readdirSync(examples, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && existsSync(join(examples, entry.name, 'blocks')))
    .map((entry) => join(examples, entry.name))
    .sort((a, b) => Number(b === STARTER) - Number(a === STARTER) || (a < b ? -1 : 1));
}

/** The themes beside the starter, by the id they share with their template: `examples/theme-<id>`. */
export function themeIds(examples = EXAMPLES) {
  return themeDirs(examples)
    .map((dir) => basename(dir))
    .filter((name) => name.startsWith(PREFIX))
    .map((name) => name.slice(PREFIX.length));
}

export const themeDirOf = (id) => join(EXAMPLES, `${PREFIX}${id}`);

/** Its name to pnpm and Vitest. Not `theme-<id>`: `theme-core` and others are packages of the kit. */
export const themeName = (id) => `${id}-theme`;
