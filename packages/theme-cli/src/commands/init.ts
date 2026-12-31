import { cpSync, existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { RESERVED_THEME_IDS, THEME_ID_PATTERN } from '@eldrajs/theme-core';
import { templateFilter } from '../templateExclude.mjs';
import { isTemplateId, versionsOf } from '../siteTemplates.mjs';
import { fetchList, fetchTemplate, writeFiles } from '../templateArchive.mjs';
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

export interface TemplateInitOptions extends InitOptions {
  /** For tests: stands in for `fetch`. */
  request?: typeof fetch;
}

export interface TemplateInitResult extends InitResult {
  /** The version of the template the theme was made from. */
  version: string;
  /** Eldra has withdrawn that version. */
  withdrawn: boolean;
}

interface ThemePackage {
  name: string;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  eldra: { themeId: string; defaultLocale: string };
}

export function initTheme(targetDir: string, options: InitOptions = {}): InitResult {
  assertEmpty(targetDir);
  const themeId = resolveThemeId(targetDir, options.themeId);
  const { source, kitDir } = templateSource();
  const shipped = readdirSync(join(source, 'i18n'));
  const locale = resolveLocale(readFileSync(join(source, 'package.json')), shipped, options.locale);

  cpSync(source, targetDir, { recursive: true, filter: templateFilter(source) });
  if (kitDir !== undefined) prepareTemplate(targetDir, kitDir);
  return { themeId, locale, workspace: finishTheme(targetDir, themeId, locale) };
}

const TEMPLATE = /^([^@]+)(?:@(\d+\.\d+\.\d+))?$/;

/**
 * A theme from one of Eldra's site templates (`northwind`, or a version of it: `northwind@1.2.0`),
 * as Eldra builds it for the shops on that template. It keeps the template's own theme id, which is
 * what a shop's content is filed under, so a shop can go on from its own copy.
 */
export async function initThemeFromTemplate(
  targetDir: string,
  template: string,
  options: TemplateInitOptions = {}
): Promise<TemplateInitResult> {
  assertEmpty(targetDir);
  const [, id, wanted] = TEMPLATE.exec(template) ?? [];
  if (!isTemplateId(id)) {
    throw new Error(
      `init: "${template}" is not a template; write its id, or a version of it: northwind@1.0.0`
    );
  }
  const list = await fetchList(options.request);
  if (list === null) throw new Error('init: Eldra has not published any site template yet');
  const versions = versionsOf(list, id);
  if (versions.length === 0) {
    const known = list.templates.map((entry) => entry.id).sort();
    throw new Error(
      `init: there is no template "${id}"; ` +
        (known.length === 0 ? 'none is published' : `there is ${known.join(', ')}`)
    );
  }
  const taken =
    wanted === undefined
      ? versions.find(({ withdrawn }) => !withdrawn)
      : versions.find(({ version }) => version === wanted);
  if (taken === undefined) {
    throw new Error(
      `init: template "${id}" has no version ${wanted ?? 'to start from'}; ` +
        `the newest is ${versions[0]!.version}`
    );
  }

  const { template: about, theme } = await fetchTemplate(id, taken, options.request);
  const themeId = resolveThemeId(targetDir, options.themeId ?? about.themeId);
  const shipped = [...theme.keys()].flatMap(
    (path) => /^i18n\/([^/]+\.json)$/.exec(path)?.[1] ?? []
  );
  const locale = resolveLocale(theme.get('package.json')!.content, shipped, options.locale);

  writeFiles(theme, targetDir);
  return {
    themeId,
    locale,
    workspace: finishTheme(targetDir, themeId, locale),
    version: taken.version,
    withdrawn: taken.withdrawn === true,
  };
}

function assertEmpty(targetDir: string): void {
  if (existsSync(targetDir) && readdirSync(targetDir).length > 0) {
    throw new Error(`init: target directory ${targetDir} is not empty`);
  }
}

/** Makes the copied files a theme of their own, and answers the pnpm workspace it is in, if any. */
function finishTheme(targetDir: string, themeId: string, locale: string): string | undefined {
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
  return workspace;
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

function resolveLocale(pkg: Buffer, files: string[], given: string | undefined): string {
  const { eldra } = JSON.parse(pkg.toString('utf8')) as ThemePackage;
  if (given === undefined) return eldra.defaultLocale;
  const shipped = files.map((file) => file.replace(/\.json$/, ''));
  if (shipped.includes(given)) return given;
  throw new Error(
    `init: the theme has no texts in "${given}"; --locale takes ${shipped.join(' or ')}`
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
