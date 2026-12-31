// The form of a site template package: what Core reads (web-studio-core `pkg/templatepkg`), and what
// of the starter goes into one. Pure, so `scripts/check-templates.mjs` can hold every template to it
// on a pull request and `scripts/pack-template.mjs` before one is published.

const PACKAGE_NAME = /^@eldrajs\/template-([a-z0-9-]{1,40})$/;
const THEME_ID = /^[a-z][a-z0-9-]{1,48}$/;
/** `catalog` is reserved by Core; `starter` is what a developer's own copy of the starter has. */
const TAKEN_THEME_IDS = new Set(['catalog', 'starter']);
/** Studio's own languages: a merchant reads one of these. */
const TEXT_LOCALES = ['is-IS', 'en-US'];
const TEXT_LIMITS = { name: 80, description: 500, notes: 500 };
const MAX_PICTURE_BYTES = 60 * 1024;

/** What is wrong with a template's package.json, one sentence each. */
export function templateErrors(pkg) {
  const errors = [];
  const id = PACKAGE_NAME.exec(pkg.name ?? '')?.[1];
  if (id === undefined) errors.push('name must be @eldrajs/template-<id>');
  if (!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(pkg.version ?? '')) {
    errors.push('version must be a plain x.y.z');
  }
  if (pkg.dependencies ?? pkg.devDependencies ?? pkg.peerDependencies) {
    errors.push(
      'a template has no dependencies: a workspace one would release it to every shop with each kit release'
    );
  }
  const template = pkg.eldra?.template;
  if (template === undefined) return [...errors, 'eldra.template is missing'];

  if (template.formatVersion !== 1) errors.push('formatVersion must be 1');
  if (template.id !== id) errors.push(`id must be the package's, "${id}"`);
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
  return errors;
}

function isDemo(demo) {
  return (
    Object.keys(demo).sort().join() === 'pages,products' &&
    Object.values(demo).every((count) => Number.isInteger(count) && count > 0)
  );
}

function isListOf(value, pattern, mayBeEmpty = false) {
  if (!Array.isArray(value) || value.length > 20 || (value.length === 0 && !mayBeEmpty))
    return false;
  return value.every((entry) => typeof entry === 'string' && pattern.test(entry));
}

export function pictureErrors(bytes) {
  const isWebP =
    bytes.length > 12 &&
    bytes.toString('latin1', 0, 4) === 'RIFF' &&
    bytes.toString('latin1', 8, 12) === 'WEBP';
  if (!isWebP) return ['picture.webp is not a WebP image'];
  return bytes.length > MAX_PICTURE_BYTES ? ['picture.webp is larger than 60 KB'] : [];
}

const MAX_THEME_FILES = 10_000;
const MAX_THEME_BYTES = 200 * 1024 * 1024;

/** What the build servers refuse in a `theme.tar.gz`, from its entries (`{ path, type, size }`). */
export function archiveErrors(entries) {
  const files = entries.filter(({ type }) => type === 'File');
  const errors = entries
    .filter(({ type }) => type !== 'File' && type !== 'Directory')
    .map(({ path, type }) => `${path} is a ${type}, not a file`);
  errors.push(
    ...entries
      .filter(({ path }) => path.startsWith('/') || path.split('/').includes('..'))
      .map(({ path }) => `${path} is outside the project`)
  );
  if (!files.some(({ path }) => path === 'package.json')) errors.push('no package.json at the top');
  if (files.length > MAX_THEME_FILES) errors.push(`more than ${MAX_THEME_FILES} files`);
  // Every entry has a header of 512 bytes, and content fills whole blocks.
  const bytes = entries.reduce((sum, { size }) => sum + 512 + Math.ceil(size / 512) * 512, 0);
  if (bytes > MAX_THEME_BYTES) errors.push('more than 200 MB unpacked');
  return errors;
}

/** The index lists every template of the repository, and nothing else. */
export function indexErrors(index, templateNames) {
  const listed = index.eldra?.templates;
  if (!Array.isArray(listed)) return ['the index has no eldra.templates'];
  return [
    ...templateNames
      .filter((name) => !listed.includes(name))
      .map((name) => `the index does not list ${name}`),
    ...listed
      .filter((name) => !templateNames.includes(name))
      .map((name) => `the index lists ${name}, which is no template here`),
  ];
}

/**
 * The package.json a template is published with: `eldra.template` also names the kit commit and the
 * theme's breakpoints.
 */
export function publishedPackage(pkg, commit, breakpoints) {
  const { source: _source, ...template } = pkg.eldra.template;
  const { name, version, description, keywords, homepage, bugs, license, repository } = pkg;
  return {
    name,
    version,
    description,
    keywords,
    homepage,
    bugs,
    license,
    repository,
    publishConfig: pkg.publishConfig,
    eldra: { template: { ...template, commit, breakpoints } },
  };
}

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
  'tsconfig.storybook.json',
  'vitest-axe.d.ts',
  'vitest.config.ts',
]);

/** Whether a file of the starter (its relative path) is part of what a shop's build needs. */
export function copiedIntoTemplate(path) {
  const parts = path.split(/[\\/]/);
  if (parts.some((part) => LEFT_OUT_DIRS.has(part)) || LEFT_OUT_TOP.has(parts[0])) return false;
  // The scan writes these again from each block's own preview.png.
  if (parts[0] === '.eldra' && (parts[1] === 'previews' || parts[1] === 'previews.json'))
    return false;
  return !/\.(stories|spec)\.ts$/.test(path);
}

const BUILD_SCRIPTS = ['dev', 'generate', 'validate'];
/** The starter's development packages a build or `eldra-theme` needs; the rest are for its tests. */
const BUILD_DEV_DEPENDENCIES = [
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
 * What a patch release may not do: it reaches every shop by itself, so it changes nothing a shop's
 * content or design is stored against, and starts no page or form. Words an editor reads, a block's
 * example content and its picture may change. Both are a manifest with the theme's `breakpoints`,
 * which are in the package's `eldra.template` because a manifest may not have them.
 */
export function patchRefusals(previous, next) {
  return [
    ...differences(blockShapes(previous), blockShapes(next)),
    ...differences(tokenIds(previous), tokenIds(next)),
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
  `${refusals.join(', ')}. Release a minor version (type the commit \`feat\`).`;
