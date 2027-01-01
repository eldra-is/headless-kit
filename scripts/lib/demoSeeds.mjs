import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { scanTheme } from '../../packages/vite-plugin-theme/dist/scan.js';
import { fillPhotos } from './demoFormat.mjs';
import { readJson } from './localPackages.mjs';
import { templatePaths } from './templates.mjs';

const SOURCE_LOCALE = 'en-US';
const EMAIL = /^[^\s@]+@[^\s@]+$/;
/** Keys of a link that say where it goes or how it looks; the rest is copy. */
const LINK_SETTINGS = new Set(['kind', 'url', 'display', 'tone', 'icon', 'badgeTone', 'target']);

/** `demo/seeds.json` of a template, made from its `demo-content.mjs` and `demo/strings`. */
export async function buildDemoSeeds(id) {
  const { dir, themeDir } = templatePaths(id);
  const catalog = readJson(join(dir, 'demo', 'catalog.json'));
  const { demoContent } = await import(pathToFileURL(join(dir, 'demo-content.mjs')).href);
  const { templates, templateRoles, contentPages } = demoContent();
  const words = translator(dir, catalog.locales);

  const fields = blockFields(themeDir);
  const translated = (block) =>
    block.apiId === undefined
      ? block
      : { ...block, data: localize(block.data, fields.get(block.apiId), words) };
  const declared = {
    templates: templates.map((seed) => ({ ...seed, blocks: seed.blocks.map(translated) })),
    templateRoles: {
      header: translated(templateRoles.header),
      footer: translated(templateRoles.footer),
    },
  };
  const pageTitles = Object.fromEntries(
    templates.flatMap(({ page, title }) => (page ? [[page.slug, words.each(title)]] : []))
  );
  words.finish();

  // The scan takes real asset ids only, so each photo has one while it is scanned.
  const ids = photoIds(catalog);
  const { manifest, errors } = scanTheme({
    themeDir,
    framework: 'nuxt',
    templates: fillPhotos(declared.templates, ids),
    templateRoles: fillPhotos(declared.templateRoles, ids),
  });
  if (errors.length > 0) throw new Error(errors.join('\n'));
  const placeholders = new Map(
    Object.entries(ids).map(([photo, uuid]) => [uuid, `demo-photo:${photo}`])
  );
  return JSON.parse(
    JSON.stringify({
      formatVersion: 1,
      templates: manifest.templates,
      templateRoles: manifest.templateRoles,
      pageSeeds: manifest.pageSeeds,
      contentPages,
      pageTitles,
    }),
    (_key, value) => placeholders.get(value) ?? value
  );
}

/**
 * What the theme's own scan says of seeds in the form of a manifest: they are declared again as a
 * theme would and go through every check its own seeds do.
 */
export function scanSeeds(themeDir, { templates, templateRoles, pageSeeds }) {
  const pages = pageSeeds.map(({ slug, title, titles, audience, blocks }) => ({
    page: { slug },
    title,
    ...(titles && { titles }),
    ...(audience && { audience }),
    blocks: blocks.map(({ type, data, required }) =>
      type.startsWith('@')
        ? { role: type.slice(1) }
        : { apiId: type, data, ...(required && { required }) }
    ),
  }));
  const scan = scanTheme({
    themeDir,
    framework: 'nuxt',
    templates: [...templates, ...pages],
    templateRoles,
  });
  return scan.errors;
}

/** An asset id for each photo, as import-service would hand one out. */
export function photoIds(catalog) {
  return Object.fromEntries(
    catalog.images.map(({ key }, index) => [
      key,
      `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
    ])
  );
}

function blockFields(themeDir) {
  const blocks = join(themeDir, 'blocks');
  return new Map(
    readdirSync(blocks)
      .filter((name) => existsSync(join(blocks, name, 'block.json')))
      .map((name) => {
        const { apiId, fields } = readJson(join(blocks, name, 'block.json'));
        return [apiId, fields];
      })
  );
}

/** One block's data with every localized field written once per locale. */
function localize(data, fields, words) {
  const out = { ...data };
  for (const field of fields) {
    if (out[field.fieldId] !== undefined) {
      out[field.fieldId] = localizeValue(out[field.fieldId], field, words);
    }
  }
  return out;
}

function localizeValue(value, field, words) {
  // A photo that is not imported is taken out of the seeds, which must stay valid without it.
  const { multiple } = field.metadata ?? {};
  if (field.type === 'media' && (multiple || field.validators?.required)) {
    throw new Error(`${field.fieldId} is a list or required, so it cannot have a demo photo`);
  }
  if (field.localized) {
    return value === '' ? value : words.each(value, field);
  }
  if (field.type === 'composite') return localize(value, field.metadata.fields, words);
  if (field.type === 'list') {
    return value.map((item) => localizeValue(item, field.metadata.item, words));
  }
  return value;
}

/** Writes copy in each locale, and says at the end which sentences have no translation. */
function translator(dir, locales) {
  const strings = new Map(
    locales
      .filter((locale) => locale !== SOURCE_LOCALE)
      .map((locale) => [locale, readJson(join(dir, 'demo', 'strings', `${locale}.json`))])
  );
  const missing = [];
  const used = new Set();
  const word = (text, locale, context) => {
    if (locale === SOURCE_LOCALE || !/\p{L}/u.test(text) || EMAIL.test(text)) {
      return text;
    }
    const known = strings.get(locale);
    const key = known[`${context}:${text}`] === undefined ? text : `${context}:${text}`;
    used.add(`${locale}: ${key}`);
    if (known[key] === undefined) missing.push(`${locale}: ${JSON.stringify(text)}`);
    return known[key];
  };
  const inLocale = (value, locale, context, isCopy) => {
    if (typeof value === 'string') return isCopy ? word(value, locale, context) : value;
    if (Array.isArray(value)) return value.map((item) => inLocale(item, locale, context, false));
    if (typeof value !== 'object' || value === null) return value;
    const isLink = typeof value.kind === 'string';
    return Object.fromEntries(
      Object.entries(value).map(([key, member]) => [
        key,
        inLocale(
          member,
          locale,
          context,
          isLink ? !LINK_SETTINGS.has(key) : value.type === 'text' && key === 'text'
        ),
      ])
    );
  };
  return {
    each: (value, field) =>
      Object.fromEntries(
        locales.map((locale) => [locale, inLocale(value, locale, field?.fieldId, true)])
      ),
    finish() {
      const unused = [...strings].flatMap(([locale, known]) =>
        Object.keys(known)
          .map((key) => `${locale}: ${key}`)
          .filter((key) => !used.has(key))
      );
      const problems = [
        ...[...new Set(missing)].map((line) => `no translation: ${line}`),
        ...unused.map((line) => `no longer used: ${line}`),
      ];
      if (problems.length > 0) throw new Error(problems.join('\n'));
    },
  };
}

/** The file's bytes, so a build and the check that it is up to date agree. */
export const serializeSeeds = (seeds) => `${JSON.stringify(seeds, null, 2)}\n`;
