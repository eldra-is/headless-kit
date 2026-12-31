#!/usr/bin/env node
// Writes `templates/<id>/demo/seeds.json` from the template's `demo-content.mjs` and
// `demo/strings/*.json`. Run it after a change to either, to the theme's own seeds
// (`examples/starter-nuxt/app/templates.ts`, `pages/`) or to a block's fields; `pnpm build` first.
//
//   node scripts/build-demo-seeds.mjs <id> [--check]
//
// `--check` writes nothing and fails when the file is not what it would write.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildDemoSeeds, serializeSeeds } from './lib/demoSeeds.mjs';
import { templatePaths } from './lib/templates.mjs';

const [id, check] = process.argv.slice(2);
if (id === undefined) throw new Error('usage: build-demo-seeds.mjs <id> [--check]');
const file = join(templatePaths(id).dir, 'demo', 'seeds.json');
const seeds = serializeSeeds(await buildDemoSeeds(id));
if (check !== '--check') {
  writeFileSync(file, seeds);
  console.log(file);
} else if (readFileSync(file, 'utf8') !== seeds) {
  console.error(`templates/${id}/demo/seeds.json is old: node scripts/build-demo-seeds.mjs ${id}`);
  process.exit(1);
}
