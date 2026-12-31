// Eldra's site templates as they are published: each version is one commit of this repository, and
// `templates.json` on the branch `site-templates` lists them. The rules here are the ones Core and the
// build Worker read them by (web-studio-core `pkg/templatepkg`, site-deploy-worker
// `src/build/template.ts`): change them together. Plain ESM with nothing to install, because
// `eldra-theme init --template` and the kit's publishing scripts share it, and the job that pushes
// installs nothing.

const REPOSITORY = 'eldra-is/headless-kit';
export const REPOSITORY_URL = `https://github.com/${REPOSITORY}.git`;
export const LIST_BRANCH = 'site-templates';
export const LIST_FILE = 'templates.json';
export const LIST_URL = `https://raw.githubusercontent.com/${REPOSITORY}/${LIST_BRANCH}/${LIST_FILE}`;
export const FORMAT_VERSION = 1;

const MB = 1024 * 1024;
export const LIMITS = {
  listBytes: MB,
  templates: 50,
  versions: 200,
  archiveBytes: 40 * MB,
  unpacked: { files: 10_000, bytes: 200 * MB },
  templateBytes: 256 * 1024,
  manifestBytes: 2 * MB,
};

const TEMPLATE_ID = /^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/;
const VERSION = /^(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})$/;
const COMMIT = /^[0-9a-f]{40}$/;
const TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;

const matches = (pattern) => (value) => typeof value === 'string' && pattern.test(value);
export const isTemplateId = matches(TEMPLATE_ID);
export const isVersion = matches(VERSION);
export const isCommit = matches(COMMIT);

export const tagOf = (id, version) => `site-template/${id}/${version}`;
export const archiveUrl = (commit) => `https://codeload.github.com/${REPOSITORY}/tar.gz/${commit}`;
/** The one directory everything in that archive is in. */
export const archiveFolder = (commit) => `${REPOSITORY.split('/')[1]}-${commit}/`;

/** Numeric order of two `x.y.z` versions. */
export function compareVersions(a, b) {
  const [left, right] = [a, b].map((version) => version.split('.').map(Number));
  return left[0] - right[0] || left[1] - right[1] || left[2] - right[2];
}

export const newestFirst = (a, b) => compareVersions(b.version, a.version);

/** `templates.json`, checked: the published versions of each template, newest first. */
export function parseList(raw) {
  if (raw.length > LIMITS.listBytes) throw new Error('the list of templates is larger than 1 MB');
  let list;
  try {
    list = JSON.parse(raw.toString('utf8'));
  } catch {
    throw new Error('the list of templates cannot be read');
  }
  const unique = (values) => new Set(values).size === values.length;
  const isPublished = (entry) =>
    isVersion(entry?.version) &&
    isCommit(entry.commit) &&
    matches(TIME)(entry.releasedAt) &&
    [undefined, true, false].includes(entry.withdrawn);
  const isTemplate = (entry) =>
    isTemplateId(entry?.id) &&
    Array.isArray(entry.versions) &&
    entry.versions.length <= LIMITS.versions &&
    entry.versions.every(isPublished) &&
    unique(entry.versions.map(({ version }) => version));
  const valid =
    list?.formatVersion === FORMAT_VERSION &&
    Array.isArray(list.templates) &&
    list.templates.length <= LIMITS.templates &&
    list.templates.every(isTemplate) &&
    unique(list.templates.map(({ id }) => id));
  if (!valid) {
    throw new Error(
      'the list of templates is in a form this version does not read; update the CLI'
    );
  }
  return {
    formatVersion: FORMAT_VERSION,
    templates: list.templates.map(({ id, versions }) => ({
      id,
      versions: versions
        .map(({ version, commit, releasedAt, withdrawn }) => ({
          version,
          commit,
          releasedAt,
          ...(withdrawn && { withdrawn }),
        }))
        .sort(newestFirst),
    })),
  };
}

/** The published versions of one template, newest first; none when it is not in the list. */
export const versionsOf = (list, id) =>
  list?.templates.find((template) => template.id === id)?.versions ?? [];

/**
 * One published version from its files by path, checked: its description, its manifest and the
 * theme's own files, by their path in `theme/`.
 */
export function openTemplate(files, id, version) {
  const name = `${id}@${version}`;
  const read = (path, limit = Infinity) => {
    const file = files.get(path);
    if (file === undefined) throw new Error(`${name} has no ${path}`);
    if (file.content.length > limit)
      throw new Error(`${name}: ${path} is larger than ${limit} bytes`);
    try {
      return JSON.parse(file.content.toString('utf8'));
    } catch {
      throw new Error(`${name}: ${path} cannot be read`);
    }
  };
  const template = read('template.json', LIMITS.templateBytes);
  if (template.id !== id || template.version !== version) {
    throw new Error(`${name}: its template.json names ${template.id}@${template.version}`);
  }
  if (template.formatVersion !== FORMAT_VERSION) {
    throw new Error(`${name} is in a form this version does not read; update the CLI`);
  }
  const { themeId } = read('theme/package.json').eldra ?? {};
  if (typeof themeId !== 'string' || themeId !== template.themeId) {
    throw new Error(`${name}: the theme's id is not "${template.themeId}"`);
  }
  const theme = new Map(
    [...files]
      .filter(([path]) => path.startsWith('theme/'))
      .map(([path, file]) => [path.slice('theme/'.length), file])
  );
  return { template, manifest: read('manifest.json', LIMITS.manifestBytes), theme, files };
}
