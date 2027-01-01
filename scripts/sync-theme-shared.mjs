#!/usr/bin/env node
// The themes of `examples/` share most of what is not a block: the plugins, the storefront, the test
// support, Storybook. They carry it as exact copies of the starter's, because a template is one folder
// a shop's site is built from. This writes the copies, and `--check` (in `lint:check`) refuses one that
// differs. Change the starter's file, then run this; what a theme must have otherwise it names in its
// own `theme-shared.json`, with the reason. What is shared is in `scripts/theme-shared/manifest.mjs`.
//
//   node scripts/sync-theme-shared.mjs [<id>…]
//   node scripts/sync-theme-shared.mjs --check
//   node scripts/sync-theme-shared.mjs <id> --carry <block>    a block of the starter's, as it is
import { parseArgs } from 'node:util';
import { ROOT, run } from './lib/localPackages.mjs';
import { carryBlock } from './lib/newTheme.mjs';
import { SETTINGS, sharedDrift, writeShared } from './lib/sharedFiles.mjs';
import { themeDirOf, themeIds } from './lib/themes.mjs';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    carry: { type: 'string', multiple: true, default: [] },
    check: { type: 'boolean', default: false },
  },
});
const ids = positionals.length > 0 ? positionals : themeIds();

if (values.carry.length > 0) {
  if (positionals.length !== 1) throw new Error('--carry needs the id of one theme');
  for (const block of values.carry) carryBlock(themeDirOf(ids[0]), block);
  run('pnpm', ['exec', 'oxfmt', themeDirOf(ids[0])], ROOT);
  console.log(`theme-${ids[0]}: carries ${values.carry.join(', ')}. Draw its previews again.`);
} else if (values.check) {
  const wrong = ids.flatMap((id) =>
    sharedDrift(themeDirOf(id)).map(
      (drift) => `  examples/theme-${id}/${drift.path} ${drift.wrong}`
    )
  );
  if (wrong.length > 0) {
    console.error(
      `shared files of the themes:\n${wrong.join('\n')}\nChange the starter's file and run ` +
        `"pnpm sync-themes", or name the file under "own" in the theme's ${SETTINGS} with the reason.`
    );
    process.exit(1);
  }
  console.log(`shared files: ${ids.length} themes carry them as they are`);
} else {
  for (const id of ids) {
    const changed = writeShared(themeDirOf(id));
    console.log(`theme-${id}: ${changed.length === 0 ? 'nothing to change' : changed.join(', ')}`);
  }
}
