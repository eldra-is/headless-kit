#!/usr/bin/env node
// Draws every story of a theme, its pages and its blocks, in every look it has (`looks.json`): axe with
// the real styles, no sideways scroll, and no text cut: as it is, with text at 200%, and at 320 px.
//
//   node scripts/check-looks.mjs <id>        `starter` is the starter itself
//
// Needs the theme's Storybook built (`pnpm build-storybook`) and Chromium. `check-themes` runs it,
// and `pnpm check` for the starter.
//
// A `note:` is text whose contrast axe cannot measure, over a picture or a gradient: look at it.
import { checkLooks } from './lib/lookChecks.mjs';
import { STARTER, themeDirOf } from './lib/themes.mjs';

const [id] = process.argv.slice(2);
if (id === undefined) {
  console.error('check-looks <id>');
  process.exit(1);
}
const started = Date.now();
const { looks, stories, wrong, notes } = await checkLooks(
  id === 'starter' ? STARTER : themeDirOf(id),
  { log: console.error }
);
for (const note of notes) console.log(`note: ${note}`);
if (wrong.length > 0) {
  console.error(`${wrong.length} problems in the looks of ${id}`);
  process.exit(1);
}
const seconds = Math.round((Date.now() - started) / 1000);
console.log(
  looks.length === 0
    ? `${id} has no looks`
    : `${stories} stories in ${looks.join(', ')}, in ${seconds} s`
);
