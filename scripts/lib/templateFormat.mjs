import {
  FORMAT_VERSION,
  isTemplateId,
  isVersion,
  LIMITS,
} from '../../packages/theme-cli/src/siteTemplates.mjs';

// The form of a site template: what Core reads (web-studio-core `pkg/templatepkg`), and what of the
// theme goes into one. Pure, so `scripts/check-templates.mjs` can hold every template to it on a pull
// request and `scripts/publish-templates.mjs` before one is published.

const THEME_ID = /^[a-z][a-z0-9-]{1,48}$/;
/** `catalog` is reserved by Core; `starter` is what a developer's own copy of the starter has. */
const TAKEN_THEME_IDS = new Set(['catalog', 'starter']);
/** Studio's own languages: a merchant reads one of these. */
const TEXT_LOCALES = ['is-IS', 'en-US'];
const TEXT_LIMITS = { name: 80, description: 500, notes: 500 };
const MAX_PICTURE_BYTES = 60 * 1024;
const LOOK_ID = /^[a-z][a-z0-9-]{0,30}$/;

/** The picture merchants pick a look by, beside `picture.webp`. */
export const lookPicture = (id) => `picture-${id}.webp`;

/** What is wrong with `templates/<id>/template.json`, one sentence each. */
export function templateErrors(template) {
  const errors = [];
  if (template.formatVersion !== FORMAT_VERSION) errors.push('formatVersion must be 1');
  if (!isTemplateId(template.id)) {
    errors.push('id must be at most 40 lower-case letters, digits and inner hyphens');
  }
  if (!isVersion(template.version)) errors.push('version must be a plain x.y.z');
  for (const key of ['commit', 'breakpoints']) {
    if (template[key] !== undefined)
      errors.push(`${key} is written when the template is published`);
  }
  if (template.withdrawn !== undefined && !isVersionList(template.withdrawn)) {
    errors.push('withdrawn must list versions as x.y.z, each once');
  }
  if (!THEME_ID.test(template.themeId ?? '') || TAKEN_THEME_IDS.has(template.themeId)) {
    errors.push(`themeId "${template.themeId}" is not one a template may have`);
  }
  if (typeof template.source !== 'string') errors.push('source must name the theme to pack');
  if (typeof template.ready !== 'boolean') errors.push('ready must be true or false');
  for (const [key, limit] of Object.entries(TEXT_LIMITS)) {
    for (const locale of TEXT_LOCALES) {
      const text = template[key]?.[locale];
      const valid =
        typeof text === 'string' &&
        text.trim() !== '' &&
        !/[\r\n]/.test(text) &&
        [...text].length <= limit;
      if (!valid) errors.push(`${key} needs one line of at most ${limit} characters in ${locale}`);
    }
  }
  if (!isListOf(template.languages, /^[a-z]{2,3}(-[A-Z]{2})?$/)) {
    errors.push('languages must list the locales the theme has texts in');
  }
  if (!isListOf(template.features, /^[A-Z][A-Z0-9_]{0,39}$/, true)) {
    errors.push('features must list organisation features by name, like ECOMMERCE');
  }
  if (template.demoUrl !== undefined && !/^https:\/\/[^/@\s]+/.test(template.demoUrl)) {
    errors.push('demoUrl must be an https address');
  }
  if (template.demo !== undefined && !isDemo(template.demo)) {
    errors.push('demo must say how many products and pages the demo data has');
  }
  if (template.looks !== undefined && !areLooks(template.looks)) {
    errors.push('looks must list each look as { "id", "picture": "picture-<id>.webp" }');
  }
  return errors;
}

const isVersionList = (value) =>
  Array.isArray(value) && value.every(isVersion) && new Set(value).size === value.length;

function isDemo(demo) {
  return (
    Object.keys(demo).sort().join() === 'pages,products' &&
    Object.values(demo).every(Number.isInteger) &&
    // No products in a site that sells none; no pages when the theme's own are all a site starts with.
    demo.products >= 0 &&
    demo.pages >= 0 &&
    demo.products + demo.pages > 0
  );
}

const areLooks = (looks) =>
  Array.isArray(looks) &&
  looks.length > 0 &&
  new Set(looks.map((look) => look?.id)).size === looks.length &&
  looks.every(
    (look) =>
      Object.keys(look ?? {})
        .sort()
        .join() === 'id,picture' &&
      LOOK_ID.test(look.id) &&
      look.picture === lookPicture(look.id)
  );

/** The looks a template shows against the ones its theme has: every one, once, and no other. */
export function lookErrors({ looks = [] }, themeLooks = []) {
  const shown = Array.isArray(looks) ? looks.map((look) => look?.id) : [];
  return [
    ...themeLooks
      .filter((id) => !shown.includes(id))
      .map((id) => `looks must have ${id}, which the theme has: pnpm template-pictures draws it`),
    ...shown
      .filter((id) => !themeLooks.includes(id))
      .map((id) => `looks has ${id}, which the theme has not`),
  ];
}

function isListOf(value, pattern, mayBeEmpty = false) {
  if (!Array.isArray(value) || value.length > 20 || (value.length === 0 && !mayBeEmpty))
    return false;
  return value.every((entry) => typeof entry === 'string' && pattern.test(entry));
}

export function pictureErrors(bytes, name = 'picture.webp') {
  const isWebP =
    bytes.length > 12 &&
    bytes.toString('latin1', 0, 4) === 'RIFF' &&
    bytes.toString('latin1', 8, 12) === 'WEBP';
  if (!isWebP) return [`${name} is not a WebP image`];
  return bytes.length > MAX_PICTURE_BYTES ? [`${name} is larger than 60 KB`] : [];
}

export const tooManyTemplates = (count) =>
  count > LIMITS.templates ? [`there may be at most ${LIMITS.templates} templates`] : [];

/** The template.json a template is published with, which also names what it was packed from. */
export function publishedTemplate(template, commit, breakpoints) {
  const { source: _source, withdrawn: _withdrawn, ...rest } = template;
  return { ...rest, commit, breakpoints };
}

/**
 * What a template says or shows otherwise than its published version, by file: a version never
 * changes once it is published. Both have `template` and the files by path.
 */
export function changedSincePublished(published, source) {
  const { commit: _commit, breakpoints: _breakpoints, ...before } = published.template;
  const { source: _source, withdrawn: _withdrawn, ...after } = source.template;
  const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])]
    .filter((key) => canonical(before[key]) !== canonical(after[key]))
    .sort();
  const paths = [...new Set([...published.files.keys(), ...source.files.keys()])]
    .filter((path) => /^picture(-[a-z0-9-]+)?\.webp$/.test(path) || path.startsWith('demo/'))
    .filter((path) => !same(published.files.get(path)?.content, source.files.get(path)))
    .sort();
  return [...(keys.length > 0 ? [`template.json (${keys.join(', ')})`] : []), ...paths];
}

const same = (a, b) => a !== undefined && b !== undefined && a.equals(b);

export const notRaised = ({ id, version }, changes) =>
  `${version} is published already and a published version never changes, but these did: ` +
  `${changes.join(', ')}. Raise \`version\` in templates/${id}/template.json and write \`notes\` ` +
  'for the merchants on it.';

const LEFT_OUT_DIRS = new Set([
  '__tests__',
  '.github',
  '.storybook',
  'node_modules',
  '.nuxt',
  '.output',
  'dist',
  'storybook-static',
  'coverage',
  'test-results',
]);
const LEFT_OUT_TOP = new Set([
  'test',
  'stories',
  'scripts',
  'README.md',
  '.gitlab-ci.yml',
  'bitbucket-pipelines.yml',
  'theme-shared.json',
  'tsconfig.storybook.json',
  'vitest-axe.d.ts',
  'vitest.config.ts',
]);

/** Whether a file of a theme (its relative path) is part of what a shop's build needs. */
export function copiedIntoTemplate(path) {
  const parts = path.split(/[\\/]/);
  if (parts.some((part) => LEFT_OUT_DIRS.has(part)) || LEFT_OUT_TOP.has(parts[0])) return false;
  // The scan writes these again from each block's own preview.png.
  if (parts[0] === '.eldra' && (parts[1] === 'previews' || parts[1] === 'previews.json'))
    return false;
  return !/\.(stories|spec)\.ts$/.test(path);
}

const BUILD_SCRIPTS = ['dev', 'generate', 'validate'];
/** The theme's development packages a build or `eldra-theme` needs; the rest are for its tests. */
export const BUILD_DEV_DEPENDENCIES = [
  '@eldrajs/theme-cli',
  '@eldrajs/vite-plugin-theme',
  '@tailwindcss/vite',
  'tailwindcss',
  'typescript',
  'vue',
];

/** The project's package.json with only what a build runs, and one version of each kit package. */
export function buildDependenciesOnly(pkg) {
  const only = (group, names) =>
    Object.fromEntries(Object.entries(group ?? {}).filter(([name]) => names.includes(name)));
  const exact = (group) =>
    Object.fromEntries(
      Object.entries(group ?? {}).map(([name, range]) => [
        name,
        name.startsWith('@eldrajs/') ? range.replace(/^\^/, '') : range,
      ])
    );
  return {
    ...pkg,
    scripts: only(pkg.scripts, BUILD_SCRIPTS),
    dependencies: exact(pkg.dependencies),
    devDependencies: exact(only(pkg.devDependencies, BUILD_DEV_DEPENDENCIES)),
  };
}

const WORDS = new Set(['name', 'helpText', 'description', 'placeholder', 'label']);
/** What a theme starts a site with. A site already running on it gets a new one on its next build. */
const SEEDS = ['templates', 'templateRoles', 'pageSeeds', 'formSeeds', 'dataTypeSeeds'];

/**
 * What a patch of a template may not do: it reaches every shop by itself, so it changes nothing a shop's
 * content or design is stored against, and starts no page or form. Words an editor reads, a look's name
 * and description, a block's example content and its picture may change. That it draws no page
 * differently, in any look, is `templateRelease.mjs`'s to check. Both are a manifest with the theme's
 * `breakpoints`, which are in `template.json` because a manifest may not have them.
 */
export function patchRefusals(previous, next) {
  return [
    ...differences(blockShapes(previous), blockShapes(next)),
    ...differences(tokenIds(previous), tokenIds(next)),
    ...differences(lookIds(previous), lookIds(next)),
    ...(previous.looks?.default === next.looks?.default ? [] : ['default look changed']),
    ...['breakpoints', ...SEEDS]
      .filter((part) => canonical(previous[part]) !== canonical(next[part]))
      .map((part) => `${part} changed`),
  ];
}

function differences(before, after) {
  return [
    ...[...before.keys()].filter((id) => !after.has(id)).map((id) => `${id} removed`),
    ...[...after]
      .filter(([id, shape]) => before.get(id) !== shape)
      .map(([id]) => `${id} ${before.has(id) ? 'changed' : 'added'}`),
  ];
}

function blockShapes({ blocks }) {
  return new Map(
    blocks.map(({ apiId, version, fields, groups, slots, migrations }) => [
      apiId,
      canonical({
        version,
        fields: withoutWords(fields),
        groups: withoutWords(groups),
        slots: withoutWords(slots),
        // In a migration a `label` is the name of a field.
        migrations,
      }),
    ])
  );
}

function tokenIds({ tokens = {} }) {
  return new Map(
    Object.entries(tokens).flatMap(([kind, set]) =>
      typeof set === 'object' && set !== null
        ? Object.keys(set).map((id) => [`token ${kind}/${id}`, ''])
        : []
    )
  );
}

const lookIds = ({ looks }) => new Map((looks?.looks ?? []).map(({ id }) => [`look ${id}`, '']));

const withoutWords = (value) =>
  value === undefined
    ? undefined
    : JSON.parse(JSON.stringify(value, (key, member) => (WORDS.has(key) ? undefined : member)));

/** One text for one value, whatever order its keys were written in. */
const canonical = (value) =>
  JSON.stringify(value, (_key, member) =>
    typeof member === 'object' && member !== null && !Array.isArray(member)
      ? Object.fromEntries(Object.entries(member).sort(([a], [b]) => (a < b ? -1 : 1)))
      : member
  );

export const refusedPatch = (version, previous, refusals) =>
  `${version} is a patch, which reaches every shop by itself, but since ${previous}: ` +
  `${refusals.join(', ')}. Raise it to a minor version.`;
