import { cpSync, existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { RESERVED_THEME_IDS, THEME_ID_PATTERN } from '@eldrajs/theme-core';
import { templateFilter } from '../templateExclude.mjs';
import { enclosingWorkspace, prepareTemplate, THEME_GITIGNORE } from '../templateSetup.mjs';

export interface InitOptions {
  /** The theme's permanent id; made from the directory's name when left out. */
  themeId?: string;
  /** `eldra.defaultLocale`: one of the starter's `i18n/<tag>.json` catalogues. */
  locale?: string;
}

export interface InitResult {
  themeId: string;
  locale: string;
  /** A pnpm workspace above the theme, whose `pnpm-workspace.yaml` is the one pnpm reads. */
  workspace?: string;
}

interface ThemePackage {
  name: string;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  eldra: { themeId: string; defaultLocale: string };
}

export function initTheme(targetDir: string, options: InitOptions = {}): InitResult {
  if (existsSync(targetDir) && readdirSync(targetDir).length > 0) {
    throw new Error(`init: target directory ${targetDir} is not empty`);
  }
  const themeId = resolveThemeId(targetDir, options.themeId);
  const { source, kitDir } = templateSource();
  const locale = resolveLocale(source, options.locale);

  cpSync(source, targetDir, { recursive: true, filter: templateFilter(source) });
  if (kitDir !== undefined) prepareTemplate(targetDir, kitDir);
  writeFileSync(join(targetDir, '.gitignore'), THEME_GITIGNORE);

  const workspace = enclosingWorkspace(targetDir);
  // Its own file would cut the theme off from the workspace it was put in.
  if (workspace !== undefined) rmSync(join(targetDir, 'pnpm-workspace.yaml'));

  editJson<ThemePackage>(join(targetDir, 'package.json'), (pkg) => {
    pkg.name = themeId;
    pkg.eldra = { ...pkg.eldra, themeId, defaultLocale: locale };
  });
  editJson<{ theme: { id: string; name: string }; messages: { defaultLocale: string } }>(
    join(targetDir, '.eldra', 'manifest.json'),
    (manifest) => {
      manifest.theme = { ...manifest.theme, id: themeId, name: themeId };
      manifest.messages.defaultLocale = locale;
    }
  );
  return { themeId, locale, workspace };
}

function resolveThemeId(targetDir: string, given: string | undefined): string {
  const themeId = given ?? slugify(basename(targetDir));
  if (THEME_ID_PATTERN.test(themeId) && !RESERVED_THEME_IDS.includes(themeId)) return themeId;
  const rule =
    '2 to 49 lower-case letters, digits and hyphens, starting with a letter' +
    ` (and not ${RESERVED_THEME_IDS.map((id) => `"${id}"`).join(', ')})`;
  throw new Error(
    given === undefined
      ? `init: no theme id can be made from the directory name "${basename(targetDir)}"; pass --theme-id: ${rule}`
      : `init: "${given}" is not a valid theme id: ${rule}`
  );
}

const LETTERS: Readonly<Record<string, string>> = { ð: 'd', þ: 'th', æ: 'ae', ø: 'o', ß: 'ss' };

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[ðþæøß]/g, (letter) => LETTERS[letter]!)
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^[^a-z]+/, '')
    .slice(0, 49)
    .replace(/-+$/, '');
}

function resolveLocale(source: string, given: string | undefined): string {
  const { eldra } = JSON.parse(readFileSync(join(source, 'package.json'), 'utf8')) as ThemePackage;
  if (given === undefined) return eldra.defaultLocale;
  const shipped = readdirSync(join(source, 'i18n')).map((file) => file.replace(/\.json$/, ''));
  if (shipped.includes(given)) return given;
  throw new Error(
    `init: the starter has no texts in "${given}"; --locale takes ${shipped.join(' or ')}`
  );
}

function editJson<T>(path: string, edit: (value: T) => void): void {
  const value = JSON.parse(readFileSync(path, 'utf8')) as T;
  edit(value);
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`);
}

/** The packed `template/`, or in the kit's workspace the starter itself, which is not prepared. */
function templateSource(): { source: string; kitDir?: string } {
  const at = (path: string): string => fileURLToPath(new URL(path, import.meta.url));
  const isTheme = (dir: string): boolean => existsSync(join(dir, 'package.json'));
  for (const kitDir of [at('../../..'), at('../../../..')]) {
    const source = join(kitDir, 'examples', 'starter-nuxt');
    if (isTheme(source) && isTheme(join(kitDir, 'packages', 'theme-cli')))
      return { source, kitDir };
  }
  const packed = [at('../template'), at('../../template')].find(isTheme);
  if (packed === undefined)
    throw new Error('starter template not found (package built without template/)');
  return { source: packed };
}
