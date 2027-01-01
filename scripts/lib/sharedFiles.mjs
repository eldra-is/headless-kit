import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { EVERY, OWN, OWN_OF_A_BLOCK, SHOP } from '../theme-shared/manifest.mjs';
import { readJson, ROOT } from './localPackages.mjs';
import { STARTER } from './themes.mjs';

/** What a theme says of its shared files, at its root. */
export const SETTINGS = 'theme-shared.json';
const OVERLAYS = join(ROOT, 'scripts', 'theme-shared');

/** Every file under a folder, as paths with `/` from it. */
export function filesUnder(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(dir, join(entry.parentPath, entry.name)).split(sep).join('/'))
    .sort();
}

const within = (path, entries) =>
  entries.some((entry) => (entry.endsWith('/') ? path.startsWith(entry) : path === entry));

/** The starter's files a list names; a name with nothing behind it is a slip in the list. */
function starterFiles(entries, starter) {
  return entries.flatMap((entry) => {
    const found = entry.endsWith('/')
      ? filesUnder(join(starter, entry)).map((path) => `${entry}${path}`)
      : [entry].filter((path) => existsSync(join(starter, path)));
    if (found.length === 0) throw new Error(`the starter has no ${entry}`);
    return found.filter((path) => !within(path, OWN));
  });
}

/** `{ shop, own, carry }` of a theme, checked. */
export function readSettings(themeDir) {
  const { shop, own = {}, carry = [], ...unknown } = readJson(join(themeDir, SETTINGS));
  const wrong =
    typeof shop !== 'boolean'
      ? 'shop must be true or false'
      : Object.keys(unknown).length > 0
        ? `${Object.keys(unknown).join(', ')} is not a setting`
        : Object.values(own).some((why) => typeof why !== 'string' || why.trim() === '')
          ? 'own must say why of each file'
          : undefined;
  if (wrong !== undefined) throw new Error(`${SETTINGS}: ${wrong}`);
  return { shop, own, carry };
}

/** The shared files of a theme by path, each with the file it is a copy of. */
export function sharedFiles({ shop, carry }, { starter = STARTER, overlays = OVERLAYS } = {}) {
  const files = new Map();
  const add = (root, paths) => paths.forEach((path) => files.set(path, join(root, path)));
  add(starter, starterFiles(EVERY, starter));
  add(join(overlays, 'every'), filesUnder(join(overlays, 'every')));
  if (shop) add(starter, starterFiles(SHOP, starter));
  else add(join(overlays, 'site'), filesUnder(join(overlays, 'site')));
  for (const path of carry) {
    const block = path.startsWith('blocks/');
    add(
      starter,
      starterFiles([block && !path.endsWith('/') ? `${path}/` : path], starter).filter(
        (file) => !block || !within(file.slice(path.replace(/\/$/, '').length + 1), OWN_OF_A_BLOCK)
      )
    );
  }
  return files;
}

/**
 * What is wrong with a theme's shared files: one that differs from the file it is a copy of, one that
 * is missing, one of the shop's in a theme without one, and an exception that is none.
 */
export function sharedDrift(themeDir, sources) {
  const settings = readSettings(themeDir);
  const files = sharedFiles(settings, sources);
  const drift = [];
  for (const [path, source] of files) {
    if (path in settings.own) continue;
    const copy = join(themeDir, path);
    if (!existsSync(copy)) drift.push({ path, wrong: 'is missing', source });
    else if (!readFileSync(copy).equals(readFileSync(source))) {
      drift.push({ path, wrong: 'differs', source });
    }
  }
  const shop = settings.shop ? [] : starterFiles(SHOP, sources?.starter ?? STARTER);
  for (const path of shop) {
    if (!files.has(path) && !(path in settings.own) && existsSync(join(themeDir, path))) {
      drift.push({ path, wrong: 'is the shop’s, and this theme has none' });
    }
  }
  for (const path of Object.keys(settings.own)) {
    if (!files.has(path) && !shop.includes(path)) {
      drift.push({ path, wrong: `is no shared file, so ${SETTINGS} need not name it`, settings });
    }
  }
  return drift;
}

/** Makes a theme's shared files the same as what they are copies of. Answers what it changed. */
export function writeShared(themeDir, sources) {
  const changed = sharedDrift(themeDir, sources).filter(({ settings }) => settings === undefined);
  for (const { path, source } of changed) {
    const copy = join(themeDir, path);
    if (source === undefined) rmSync(copy);
    else {
      mkdirSync(dirname(copy), { recursive: true });
      writeFileSync(copy, readFileSync(source));
    }
  }
  return changed.map(({ path }) => path);
}
