import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { catalogErrors, seedErrors } from './demoFormat.mjs';
import { readJson, ROOT } from './localPackages.mjs';
import { readSettings } from './sharedFiles.mjs';
import { lookErrors, pictureErrors, templateErrors, tooManyTemplates } from './templateFormat.mjs';
import { STARTER, themeDirOf } from './themes.mjs';

const TEMPLATES_DIR = join(ROOT, 'templates');

/** Every folder of `templates/` is a template. */
export function templateIds() {
  return readdirSync(TEMPLATES_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
}

export function templatePaths(id) {
  const dir = join(TEMPLATES_DIR, id);
  const template = readJson(join(dir, 'template.json'));
  return { dir, template, themeDir: resolve(dir, template.source ?? '.') };
}

/** One template's template.json and directories, with everything that is wrong with it. */
export function readTemplate(id) {
  const { dir, template, themeDir } = templatePaths(id);
  const errors = templateErrors(template);
  if (!existsSync(join(dir, 'README.md'))) errors.push('README.md is missing');
  if (template.id !== id) errors.push(`it is in templates/${id}, not its own id`);
  for (const language of template.languages ?? []) {
    if (!existsSync(join(themeDir, 'i18n', `${language}.json`))) {
      errors.push(`languages names ${language}, which the theme has no texts in`);
    }
  }
  errors.push(...themeErrors(id, template, themeDir));
  errors.push(...lookErrors(template, lookIds(themeDir)));
  for (const name of pictureNames(template)) {
    const picture = join(dir, name);
    errors.push(
      ...(existsSync(picture) ? pictureErrors(readFileSync(picture), name) : [`${name} is missing`])
    );
  }
  errors.push(...demoErrors(dir, template.demo));
  return { dir, themeDir, template, errors };
}

/** The looks a theme has (`looks.json`), in its order; none without the file. */
export function lookIds(themeDir) {
  const file = join(themeDir, 'looks.json');
  return existsSync(file) ? (readJson(file).looks ?? []).map(({ id }) => id) : [];
}

const pictureNames = ({ looks }) => [
  'picture.webp',
  ...(Array.isArray(looks) ? looks.map((look) => look?.picture) : []).filter(
    (name) => typeof name === 'string' && /^picture-[a-z0-9-]+\.webp$/.test(name)
  ),
];

/** The theme a template is made from: Northwind's is the starter, every other has one of its own. */
function themeErrors(id, { features = [] }, themeDir) {
  if (themeDir === STARTER) return [];
  if (themeDir !== themeDirOf(id) || !existsSync(themeDir)) {
    return [`source must be ../../examples/theme-${id}`];
  }
  return features.includes('ECOMMERCE') === readSettings(themeDir).shop
    ? []
    : ['features must have ECOMMERCE when the theme has a shop, and only then'];
}

/** Every template there is, and everything that is wrong with any. */
export function readTemplates() {
  const templates = templateIds().map((id) => ({ id, ...readTemplate(id) }));
  const errors = [
    ...tooManyTemplates(templates.length),
    ...templates.flatMap(({ id, errors: own }) => own.map((error) => `templates/${id}: ${error}`)),
  ];
  return { templates, errors };
}

/** The files of a template that are published as they are here, by their path in its folder. */
export function writtenFiles(dir, template) {
  const demo = existsSync(join(dir, 'demo'))
    ? [
        ...['catalog.json', 'seeds.json', 'CREDITS.md'].map((name) => `demo/${name}`),
        ...readdirSync(join(dir, 'demo', 'images')).map((name) => `demo/images/${name}`),
      ]
    : [];
  return new Map(
    [...pictureNames(template), 'README.md', ...demo].map((path) => [
      path,
      readFileSync(join(dir, path)),
    ])
  );
}

/** The demo data in `demo/`, held to its form and to what `demo` in template.json says of it. */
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
