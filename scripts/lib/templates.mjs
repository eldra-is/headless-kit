import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { readJson, ROOT } from './localPackages.mjs';
import { pictureErrors, templateErrors } from './templateFormat.mjs';

export const TEMPLATES_DIR = join(ROOT, 'templates');
/** `templates/index` is the list of templates, not one. */
export const INDEX = 'index';

export function templateIds() {
  return readdirSync(TEMPLATES_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && entry.name !== INDEX)
    .map((entry) => entry.name)
    .sort();
}

/** One template's package.json and directories, with everything that is wrong with it. */
export function readTemplate(id) {
  const dir = join(TEMPLATES_DIR, id);
  const pkg = readJson(join(dir, 'package.json'));
  const errors = templateErrors(pkg);
  const themeDir = resolve(dir, pkg.eldra?.template?.source ?? '.');
  if (pkg.eldra?.template?.id !== id) errors.push(`it is in templates/${id}, not its own id`);
  for (const language of pkg.eldra?.template?.languages ?? []) {
    if (!existsSync(join(themeDir, 'i18n', `${language}.json`))) {
      errors.push(`languages names ${language}, which the theme has no texts in`);
    }
  }
  const picture = join(dir, 'picture.webp');
  errors.push(
    ...(existsSync(picture) ? pictureErrors(readFileSync(picture)) : ['picture.webp is missing'])
  );
  return { dir, themeDir, pkg, errors };
}
