import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { readJson, ROOT, writeJson } from './localPackages.mjs';
import { filesUnder, readSettings, SETTINGS, writeShared } from './sharedFiles.mjs';
import { STARTER, themeName } from './themes.mjs';

const SKELETON = join(ROOT, 'scripts', 'theme-shared', 'new');

/** The starter's blocks a shop begins with as they are: what they do is the same in every shop. */
const SHOP_BLOCKS = {
  cart: { emptyLinkHref: '/products' },
  search: { types: [{ type: 'products' }, { type: 'pages' }], popularSearches: [] },
  'account-sign-in': {},
  'account-profile': {},
  'account-orders': {},
  'account-order': {},
  'account-addresses': {},
  'account-data': {},
};
/** What a carried block reads that is no shared file: it is carried with the block. */
const CARRIED_WITH = { search: ['app/composables/useResultsMore.ts'] };
const entriesOf = (block) => [`blocks/${block}`, ...(CARRIED_WITH[block] ?? [])];
/** What those mocks say of the starter's own shop. */
const STARTER_WORDS = ['note', 'emptyText', 'placeholder', 'noResultsCollection'];

/** The pages a shop starts with, each with the block it is for. `page` is the block's data on it. */
const SHOP_PAGES = [
  { name: 'products', title: 'All products', block: 'products', data: { title: 'All products' } },
  {
    name: 'cart',
    title: 'Your cart',
    block: 'cart',
    data: { variant: 'page', emptyLinkHref: '/products' },
  },
  { name: 'search', title: 'Search', block: 'search', data: { variant: 'results-page' } },
  { name: 'sign-in', title: 'Sign in', block: 'account-sign-in', data: { returnTo: '/account' } },
  {
    name: 'account',
    title: 'Your account',
    block: 'account-profile',
    data: { showDelete: true },
    signedIn: true,
  },
  { name: 'account-orders', title: 'Your orders', block: 'account-orders', signedIn: true },
  { name: 'account-order', title: 'Your order', block: 'account-order', signedIn: true },
  {
    name: 'account-addresses',
    title: 'Your addresses',
    block: 'account-addresses',
    signedIn: true,
  },
  { name: 'account-data', title: 'Your information', block: 'account-data', signedIn: true },
];
const SHOP_TEMPLATES = [
  {
    name: 'product',
    schema: 'catalog:product',
    pattern: '/products/:slug',
    title: 'Product',
    block: 'product',
    data: { productHandle: 'first-product' },
  },
  {
    name: 'collection',
    schema: 'catalog:collection',
    pattern: '/collections/:slug',
    title: 'Collection',
    block: 'products',
    data: { title: 'Collection' },
  },
  {
    name: 'category',
    schema: 'catalog:category',
    pattern: '/categories/:path*',
    title: 'Category',
    block: 'products',
    data: { title: 'Category' },
  },
];

const COLORS = {
  background: '#ffffff',
  surface: '#f4f4f5',
  'surface-strong': '#e4e4e7',
  border: '#d4d4d8',
  'border-strong': '#71717a',
  overlay: '#18181bb3',
  text: '#18181b',
  muted: '#52525b',
  primary: '#27272a',
  'primary-contrast': '#ffffff',
  accent: '#3f3f46',
  'accent-contrast': '#ffffff',
  success: '#166534',
  warning: '#854d0e',
  danger: '#b91c1c',
  focus: '#18181b',
  'focus-inner': '#ffffff',
};

export const nameOf = (id) => id.replaceAll('-', ' ').replace(/^./, (first) => first.toUpperCase());

/**
 * Writes a theme a builder starts from: the shared files, a header, a footer, one plain block and the
 * front page, and with a shop its pages and the blocks that do what every shop's do. It has a look of
 * nobody's, and passes every gate. Nothing is installed or drawn here (`scripts/new-theme.mjs`).
 */
export function writeTheme(themeDir, { id, shop, name = nameOf(id) }, sources) {
  if (existsSync(themeDir)) throw new Error(`${relative(ROOT, themeDir)} is there already`);
  const starter = sources?.starter ?? STARTER;
  const write = (path, content) => {
    mkdirSync(dirname(join(themeDir, path)), { recursive: true });
    writeFileSync(join(themeDir, path), content);
  };
  const json = (path, value) => write(path, `${JSON.stringify(value, null, 2)}\n`);
  const fill = (text) => text.replaceAll('__NAME__', name);

  const parts = ['every', shop ? 'shop' : 'site'].map((part) => join(SKELETON, part));
  for (const part of parts) {
    for (const path of filesUnder(part).filter((file) => file !== 'i18n.json')) {
      write(path, fill(readFileSync(join(part, path), 'utf8')));
    }
  }

  const carried = shop ? Object.keys(SHOP_BLOCKS) : [];
  json(SETTINGS, { shop, own: {}, carry: carried.flatMap(entriesOf) });
  writeShared(themeDir, sources);
  for (const [block, data] of Object.entries(shop ? SHOP_BLOCKS : {})) {
    const mock = readJson(join(starter, 'blocks', block, 'mock.json'));
    for (const key of STARTER_WORDS) delete mock[key];
    json(`blocks/${block}/mock.json`, { ...mock, ...data });
  }

  const pages = shop ? SHOP_PAGES : [];
  const templates = shop ? SHOP_TEMPLATES : [];
  const page = (pageName, rest, ...blocks) =>
    json(`pages/${pageName}.page.json`, {
      ...rest,
      blocks: [
        ['navigation', { brandText: name, links: headerLinks(shop) }],
        ...blocks,
        ['footer', { links: [], legalText: name }],
      ].map(([apiId, data]) => ({ apiId, id: `${pageName}-${apiId}`, data })),
    });
  const text = readJson(join(SKELETON, 'every', 'blocks', 'text', 'mock.json'));
  page('home', { template: 'home', title: name }, [
    'text',
    { ...text, heading: name, level: 'page-title' },
  ]);
  for (const { name: slug, title, block, data = {} } of pages) {
    page(slug, { page: { slug }, title }, [block, data]);
  }
  for (const { name: template, title, block, data } of templates) {
    page(template, { template, title }, [block, data]);
  }

  write('app/templates.ts', templatesSource(pages, templates));
  write('app/seededPages.ts', seededPagesSource(pages));
  const iconsSource = readFileSync(join(starter, 'app', 'icons.ts'), 'utf8');
  write('app/icons.ts', shop ? iconsSource : withIcons(iconsSource, iconsIn(themeDir)));

  json('tokens.json', neutralTokens(readJson(join(starter, 'tokens.json'))));
  const own = shop ? readJson(join(SKELETON, 'shop', 'i18n.json')) : {};
  for (const locale of ['en-US', 'is-IS']) {
    const all = readJson(join(starter, 'i18n', `${locale}.json`));
    json(`i18n/${locale}.json`, { ...usedTexts(all, themeDir), ...own[locale] });
  }

  const { scripts, eldra, ...pkg } = readJson(join(starter, 'package.json'));
  const { 'demo-images': _demo, ...kept } = scripts;
  json('package.json', {
    ...pkg,
    name: themeName(id),
    scripts: kept,
    eldra: { ...eldra, themeId: id },
  });
  write('README.md', readme(id, name, shop));
}

const headerLinks = (shop) =>
  shop ? [{ kind: 'url', url: '/products', label: 'All products' }] : [];

/** The description of the template a theme becomes; not `ready`, so no merchant is offered it yet. */
export function writeTemplate(templateDir, { id, shop, name = nameOf(id) }) {
  if (existsSync(templateDir)) throw new Error(`${relative(ROOT, templateDir)} is there already`);
  mkdirSync(templateDir, { recursive: true });
  const both = (text) => ({ 'is-IS': text, 'en-US': text });
  writeJson(join(templateDir, 'template.json'), {
    formatVersion: 1,
    id,
    version: '1.0.0',
    themeId: id,
    source: `../../examples/theme-${id}`,
    ready: false,
    name: both(name),
    description: both(name),
    languages: ['en-US', 'is-IS'],
    features: shop ? ['ECOMMERCE'] : [],
    notes: both(name),
  });
  writeFileSync(
    join(templateDir, 'README.md'),
    `# ${name}

A site template [Eldra](https://eldra.is) offers when a website is made in Studio, made from
\`examples/theme-${id}\`. [The templates' README](https://github.com/eldra-is/headless-kit/tree/main/templates#readme)
says how to change one.
`
  );
}

function templatesSource(pages, templates) {
  const row = (fields) =>
    `{ ${Object.entries(fields)
      .filter(([, value]) => value !== undefined)
      .map(([key, value]) => `${key}: '${value}'`)
      .join(', ')} },`;
  const shape = templates.length
    ? `
  // A sample page names a product or a collection; a template shows the one of its own address.
  catalogShape: {
    product: { strip: ['productHandle'] },
    products: { strip: ['title'] },
  },`
    : '';
  return `import type { DeclaredSeed } from '@eldrajs/vite-plugin-theme';
import { themeSeeds } from './seeds.ts';

/**
 * What a new site on this theme starts with, made from the sample pages in \`pages/\`: the route
 * templates, and the pages with the block each is for, which an author cannot delete. How a sample page
 * becomes a seed is \`app/seeds.ts\`. Read when the theme is built, never in a browser.
 */
const seeds = themeSeeds({
  templates: [
    ${templates.map(({ name, pattern, schema, title }) => row({ fixture: name, routePattern: pattern, schemaApiId: schema, title })).join('\n    ')}
    { fixture: 'home', routePattern: '/', schemaApiId: 'home', title: 'Home' },
  ],
  pages: [
    ${pages
      .map(({ name, block, signedIn }) =>
        row({ fixture: name, required: block }).replace(
          ' },',
          signedIn ? ", audience: { audience: 'SIGNED_IN' } }," : ' },'
        )
      )
      .join('\n    ')}
  ],${shape}
});

export const starterTemplates = seeds.templates;
export const starterPages = seeds.pages;
export const starterTemplateRoles = seeds.roles;

/** Every seed \`eldra.templates\` carries: the route templates, then the pages. */
export function starterSeeds(): DeclaredSeed[] {
  return [...starterTemplates(), ...starterPages()];
}
`;
}

const seededPagesSource = (pages) => `/**
 * The slugs of the pages this theme seeds. \`./templates.ts\` reads files, so a browser cannot ask it;
 * \`test/seededPages.spec.ts\` holds the two to each other.
 */
export const SEEDED_PAGE_SLUGS: readonly string[] = [${pages.map(({ name }) => `'${name}'`).join(', ')}];
`;

/** The starter's tokens with colours and measures of nobody's. */
function neutralTokens(tokens) {
  const colors = Object.fromEntries(
    Object.entries(tokens.colors).map(([id, token]) => {
      if (COLORS[id] === undefined) throw new Error(`no neutral colour for ${id}`);
      return [id, { ...token, value: COLORS[id] }];
    })
  );
  return { ...tokens, colors };
}

const sourceFiles = (themeDir) =>
  ['app', 'blocks']
    .flatMap((folder) => filesUnder(join(themeDir, folder)).map((path) => `${folder}/${path}`))
    .filter((path) => /\.(vue|ts)$/.test(path) && !path.includes('__tests__'));

/**
 * The starter's texts a theme's own code names: whole keys, and every key under one the code puts
 * together (\`order.status.\${status}\`). The component library's (\`ui\`) are all kept.
 */
export function usedTexts(catalogue, themeDir) {
  const words = new Set();
  const prefixes = ['ui.'];
  for (const path of sourceFiles(themeDir)) {
    const source = readFileSync(join(themeDir, path), 'utf8');
    for (const [, key] of source.matchAll(/['"`]([\w-]+(?:\.[\w-]+)*)['"`]/g)) words.add(key);
    for (const [, prefix] of source.matchAll(/[`]([\w-]+\.(?:[\w-]+\.)*[\w-]*)\$\{/g)) {
      prefixes.push(prefix);
    }
  }
  const pick = (node, path) =>
    Object.fromEntries(
      Object.entries(node).flatMap(([key, value]) => {
        const at = path === '' ? key : `${path}.${key}`;
        if (typeof value === 'string') {
          const used = words.has(at) || prefixes.some((prefix) => at.startsWith(prefix));
          return used ? [[key, value]] : [];
        }
        const inside = pick(value, at);
        return Object.keys(inside).length > 0 ? [[key, inside]] : [];
      })
    );
  return pick(catalogue, '');
}

/** The icons a theme's blocks are listed with in Studio, and the two every header needs. */
function iconsIn(themeDir) {
  const blocks = filesUnder(join(themeDir, 'blocks')).filter((path) =>
    path.endsWith('/block.json')
  );
  return new Set([
    ...blocks.map((path) => readJson(join(themeDir, 'blocks', path)).icon),
    'menu-2',
    'x',
  ]);
}

/** The starter's `app/icons.ts` with these icons only. */
function withIcons(source, names) {
  const imports = new Map(
    [
      ...source.matchAll(/^import (\w+) from '@tabler\/icons\/outline\/([\w-]+)\.svg\?raw';$/gm),
    ].map(([, variable, icon]) => [variable, icon])
  );
  const missing = [...names].filter((name) => ![...imports.values()].includes(name));
  if (missing.length > 0) throw new Error(`the starter bundles no icon ${missing.join(', ')}`);
  return source
    .split('\n')
    .filter((line) => {
      const variable =
        /^import (\w+) from '@tabler/.exec(line)?.[1] ?? /^ {2}\S+: (\w+Icon),$/.exec(line)?.[1];
      return variable === undefined || names.has(imports.get(variable));
    })
    .join('\n');
}

const readme = (id, name, shop) => `# ${name}

The theme of the site template \`${id}\` (\`templates/${id}\`)${shop ? ', with a shop' : ', without a shop'}.
How a theme of this repository is made, and what it shares with the others, is in
[\`docs/starter-kit.md\`](../../docs/starter-kit.md#themes-of-this-repository).
`;

/**
 * Has a theme carry a block of the starter as it is: its source, which stays the starter's, and what of
 * it is the theme's from now on, its example content and the texts and icons the theme lacks.
 */
export function carryBlock(themeDir, block, sources) {
  const starter = sources?.starter ?? STARTER;
  const from = join(starter, 'blocks', block);
  const settings = readSettings(themeDir);
  const entry = `blocks/${block}`;
  if (!existsSync(join(from, 'block.json'))) throw new Error(`the starter has no block ${block}`);
  if (settings.carry.includes(entry)) return;
  if (existsSync(join(themeDir, entry))) throw new Error(`the theme has a ${block} of its own`);
  const source = filesUnder(from)
    .filter((path) => /\.(vue|ts)$/.test(path) && !path.includes('__tests__'))
    .map((path) => readFileSync(join(from, path), 'utf8'))
    .join('\n');
  if (!settings.shop && /useStorefront|useWishlist|useAccount/.test(source)) {
    throw new Error(`${block} reads the store, and this theme has no shop`);
  }

  writeJson(join(themeDir, SETTINGS), {
    ...settings,
    carry: [...settings.carry, ...entriesOf(block)],
  });
  writeShared(themeDir, sources);
  writeJson(join(themeDir, entry, 'mock.json'), readJson(join(from, 'mock.json')));
  for (const locale of ['en-US', 'is-IS']) {
    const path = join(themeDir, 'i18n', `${locale}.json`);
    const used = usedTexts(readJson(join(starter, 'i18n', `${locale}.json`)), themeDir);
    writeJson(path, merged(used, readJson(path)));
  }
  addIcons(themeDir, starter, `${source}\n${readFileSync(join(from, 'block.json'), 'utf8')}`);
}

/** `own` over `base`, at every depth. */
const merged = (base, own) =>
  Object.fromEntries(
    Object.entries({ ...base, ...own }).map(([key, value]) => [
      key,
      typeof value === 'object' && typeof base[key] === 'object' ? merged(base[key], value) : value,
    ])
  );

/** Adds to a theme's `app/icons.ts` the icons of the starter's that a source names and it lacks. */
function addIcons(themeDir, starter, source) {
  const path = join(themeDir, 'app', 'icons.ts');
  const icons = readFileSync(path, 'utf8');
  const all = readFileSync(join(starter, 'app', 'icons.ts'), 'utf8').split('\n');
  const lines = { imports: [], entries: [] };
  for (const line of all) {
    const [, variable, name] =
      /^import (\w+) from '@tabler\/icons\/outline\/([\w-]+)\.svg\?raw';$/.exec(line) ?? [];
    if (name === undefined || icons.includes(line)) continue;
    if (!new RegExp(`['"]${name}['"]`).test(source)) continue;
    lines.imports.push(line);
    lines.entries.push(all.find((entry) => entry.endsWith(`: ${variable},`)));
  }
  const at = icons.search(/^import \w+ from '@tabler/m);
  const added = `${icons.slice(0, at)}${lines.imports.map((line) => `${line}\n`).join('')}${icons.slice(at)}`;
  writeFileSync(
    path,
    added.replace(
      /^const RAW = \{\n/m,
      (open) => open + lines.entries.map((e) => `${e}\n`).join('')
    )
  );
}
