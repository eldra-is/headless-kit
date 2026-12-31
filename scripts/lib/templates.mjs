import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { catalogErrors, seedErrors } from './demoFormat.mjs';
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

export function templatePaths(id) {
  const dir = join(TEMPLATES_DIR, id);
  const pkg = readJson(join(dir, 'package.json'));
  return { dir, pkg, themeDir: resolve(dir, pkg.eldra?.template?.source ?? '.') };
}

/** One template's package.json and directories, with everything that is wrong with it. */
export function readTemplate(id) {
  const { dir, pkg, themeDir } = templatePaths(id);
  const errors = templateErrors(pkg);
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
  errors.push(...demoErrors(dir, pkg.eldra?.template?.demo));
  return { dir, themeDir, pkg, errors };
}

/** The demo data in `demo/`, held to its form and to what `eldra.template.demo` says of it. */
function demoErrors(dir, declared) {
  const demo = join(dir, 'demo');
  if (!existsSync(demo)) return declared === undefined ? [] : ['demo is declared but not there'];
  const catalog = readJson(join(demo, 'catalog.json'));
  const seeds = readJson(join(demo, 'seeds.json'));
  const images = readdirSync(join(demo, 'images')).map((name) => ({
    name,
    bytes: readFileSync(join(demo, 'images', name)),
  }));
  const errors = [
    ...catalogErrors(catalog, images, readFileSync(join(demo, 'CREDITS.md'), 'utf8')),
    ...seedErrors(seeds, catalog),
  ];
  const [products, pages] = [catalog.products.length, seeds.contentPages.length];
  if (declared?.products !== products || declared?.pages !== pages) {
    errors.push(`demo must be { "products": ${products}, "pages": ${pages} }`);
  }
  return errors;
}
