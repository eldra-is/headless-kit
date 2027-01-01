#!/usr/bin/env node
// Draws the pictures a template's looks are picked by, and lists them in its template.json. The
// template's own picture.webp is drawn again too: it is the default look.
//
//   pnpm template-pictures <id>
//
// Needs the kit built (`pnpm build`) and Chromium.
import { existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, run, writeJson } from './lib/localPackages.mjs';
import { lookPicture } from './lib/templateFormat.mjs';
import { writePicture } from './lib/templatePicture.mjs';
import { lookIds, templateIds, templatePaths } from './lib/templates.mjs';

const [id, ...more] = process.argv.slice(2);
if (id === undefined || more.length > 0 || !templateIds().includes(id)) {
  console.error(`template-pictures <id>: ${templateIds().join(', ')}`);
  process.exit(1);
}
const { dir, template, themeDir } = templatePaths(id);
const storybook = join(themeDir, 'storybook-static');
const built = existsSync(storybook);
run('pnpm', ['build-storybook', '--quiet'], themeDir);
await writePicture(themeDir, join(dir, 'picture.webp'));
const looks = lookIds(themeDir);
for (const look of looks) await writePicture(themeDir, join(dir, lookPicture(look)), look);
const { looks: _looks, ...rest } = template;
writeJson(join(dir, 'template.json'), {
  ...rest,
  ...(looks.length > 0 && {
    looks: looks.map((look) => ({ id: look, picture: lookPicture(look) })),
  }),
});
run('pnpm', ['exec', 'oxfmt', join(dir, 'template.json')], ROOT);
if (!built) rmSync(storybook, { recursive: true });
console.log(
  `templates/${id}: picture.webp${looks.map((look) => `, ${lookPicture(look)}`).join('')}`
);
