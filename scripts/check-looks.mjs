#!/usr/bin/env node
// Draws every story of a theme, its pages and its blocks, in every look it has (`looks.json`): axe with
// the real styles, no sideways scroll at 320 px, and nothing cut with text at 200%.
//
//   node scripts/check-looks.mjs <id>
//
// Needs the theme's Storybook built (`pnpm build-storybook`) and Chromium. `check-themes` runs it.
import { checkLooks } from './lib/lookChecks.mjs';
import { themeDirOf } from './lib/themes.mjs';

const [id] = process.argv.slice(2);
if (id === undefined) {
  console.error('check-looks <id>');
  process.exit(1);
}
const { looks, stories, wrong } = await checkLooks(themeDirOf(id), { log: console.error });
if (wrong.length > 0) {
  console.error(`${wrong.length} problems in the looks of ${id}`);
  process.exit(1);
}
console.log(
  looks.length === 0 ? `${id} has no looks` : `${stories} stories in ${looks.join(', ')}`
);
