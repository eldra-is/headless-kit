#!/usr/bin/env node
// Starts a site template with a theme of its own: `examples/theme-<id>`, which passes every gate as it
// is made, and `templates/<id>`. Then write your own blocks, pages, tokens, styles and texts in it.
//
//   pnpm new-theme <id> [--no-shop] [--name "The name"]
//
// Needs the kit built (`pnpm build`) and Chromium, for the previews.
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { nameOf, writeTemplate, writeTheme } from './lib/newTheme.mjs';
import { ROOT, run } from './lib/localPackages.mjs';
import { writePicture } from './lib/templatePicture.mjs';
import { templateErrors } from './lib/templateFormat.mjs';
import { themeDirOf, themeName } from './lib/themes.mjs';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  allowNegative: true,
  options: { shop: { type: 'boolean', default: true }, name: { type: 'string' } },
});
const [id, ...more] = positionals;
if (id === undefined || more.length > 0) {
  console.error('new-theme <id> [--no-shop] [--name "The name"]');
  process.exit(1);
}
const theme = { id, shop: values.shop, name: values.name ?? nameOf(id) };
const wrong = templateErrors({ id, themeId: id }).filter((error) => /^(id|themeId) /.test(error));
if (wrong.length > 0) {
  console.error(wrong.join('\n'));
  process.exit(1);
}

const themeDir = themeDirOf(id);
const templateDir = join(ROOT, 'templates', id);
const taken = [themeDir, templateDir].filter((dir) => existsSync(dir));
if (taken.length > 0) {
  console.error(`there already: ${taken.join(', ')}`);
  process.exit(1);
}
const lockfile = join(ROOT, 'pnpm-lock.yaml');
const locked = readFileSync(lockfile);
writeTemplate(templateDir, theme);
try {
  writeTheme(themeDir, theme);
  const pnpm = (...args) => run('pnpm', args, themeDir);
  console.log(`examples/theme-${id}: installing`);
  run('pnpm', ['install', '--no-frozen-lockfile', '--prefer-offline'], ROOT);
  run('pnpm', ['exec', 'oxfmt', themeDir, templateDir], ROOT);
  pnpm('exec', 'nuxi', 'prepare');
  console.log(`examples/theme-${id}: drawing the previews`);
  pnpm('previews');
  await writePicture(themeDir, join(templateDir, 'picture.webp'));
  rmSync(join(themeDir, 'storybook-static'), { recursive: true });
} catch (error) {
  rmSync(templateDir, { recursive: true, force: true });
  rmSync(themeDir, { recursive: true, force: true });
  writeFileSync(lockfile, locked);
  console.error(String(error.stdout ?? ''), String(error.stderr ?? ''), error.message);
  process.exit(1);
}
console.log(`examples/theme-${id} and templates/${id} are made. Next:
  pnpm --filter ${themeName(id)} storybook     the blocks and the pages
  node scripts/check-theme.mjs ${id}       every gate of this theme`);
