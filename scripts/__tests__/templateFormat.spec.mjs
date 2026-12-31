import { describe, expect, it } from 'vitest';
import {
  archiveErrors,
  buildDependenciesOnly,
  copiedIntoTemplate,
  indexErrors,
  patchRefusals,
  pictureErrors,
  publishedPackage,
  templateErrors,
} from '../lib/templateFormat.mjs';

const pkg = () => ({
  name: '@eldrajs/template-shop',
  version: '1.0.0',
  scripts: { x: 'y' },
  repository: { url: 'git+https://example.test' },
  eldra: {
    template: {
      formatVersion: 1,
      id: 'shop',
      themeId: 'shop',
      source: '../../examples/starter-nuxt',
      ready: false,
      name: { 'is-IS': 'Búð', 'en-US': 'Shop' },
      description: { 'is-IS': 'Lýsing.', 'en-US': 'Text.' },
      languages: ['is-IS', 'en-US'],
      features: ['ECOMMERCE'],
      notes: { 'is-IS': 'Fyrsta.', 'en-US': 'First.' },
    },
  },
});
const withTemplate = (change) => {
  const value = pkg();
  Object.assign(value.eldra.template, change);
  return value;
};

describe('templateErrors', () => {
  it('accepts a template', () => {
    expect(templateErrors(pkg())).toEqual([]);
    expect(templateErrors(withTemplate({ demo: { products: 8, pages: 5 } }))).toEqual([]);
  });

  it.each([
    ['another id than the package', { id: 'other' }, /id/],
    ['a theme id Core refuses', { themeId: 'My Shop' }, /themeId/],
    ['the starter id every init used to give', { themeId: 'starter' }, /themeId/],
    ['a reserved theme id', { themeId: 'catalog' }, /themeId/],
    ['another format', { formatVersion: 2 }, /formatVersion/],
    ['no readiness', { ready: undefined }, /ready/],
    ['a name in one language only', { name: { 'en-US': 'Shop' } }, /name.*is-IS/],
    ['an empty text', { description: { 'is-IS': ' ', 'en-US': 'Text.' } }, /description.*is-IS/],
    ['a text over two lines', { notes: { 'is-IS': 'a\nb', 'en-US': 'c' } }, /notes.*is-IS/],
    ['a long name', { name: { 'is-IS': 'a'.repeat(81), 'en-US': 'b' } }, /name.*is-IS/],
    ['a language that is no locale', { languages: ['icelandic'] }, /languages/],
    ['a feature that is no feature', { features: ['shop'] }, /features/],
    ['a demo address that is not https', { demoUrl: 'http://x.test' }, /demoUrl/],
    ['demo data it does not count', { demo: { products: 8 } }, /demo/],
    ['a demo with nothing in it', { demo: { products: 0, pages: 5 } }, /demo/],
  ])('refuses %s', (_name, change, message) => {
    expect(templateErrors(withTemplate(change)).join('\n')).toMatch(message);
  });

  it('refuses a dependency, which would tie its releases to the kit packages', () => {
    expect(
      templateErrors({ ...pkg(), devDependencies: { '@eldrajs/ui': 'workspace:*' } }).join()
    ).toMatch(/dependencies/);
  });

  it('refuses a version with anything but three numbers', () => {
    expect(templateErrors({ ...pkg(), version: '1.0.0-beta.1' }).join()).toMatch(/version/);
  });

  it('refuses a package name Core does not read', () => {
    expect(templateErrors({ ...pkg(), name: '@eldrajs/shop' }).join()).toMatch(/name/);
  });
});

describe('pictureErrors', () => {
  const webp = (size) => {
    const bytes = Buffer.alloc(size);
    bytes.write('RIFF', 0);
    bytes.write('WEBP', 8);
    return bytes;
  };
  it('takes a WebP of at most 60 KB', () => {
    expect(pictureErrors(webp(60 * 1024))).toEqual([]);
    expect(pictureErrors(webp(60 * 1024 + 1)).join()).toMatch(/60 KB/);
    expect(pictureErrors(Buffer.from('\x89PNG and more bytes')).join()).toMatch(/WebP/);
  });
});

describe('archiveErrors', () => {
  const file = (path, size = 1) => ({ path, type: 'File', size });
  const root = file('package.json');
  it('accepts plain files and directories with package.json at the top', () => {
    expect(archiveErrors([root, { path: 'app/', type: 'Directory', size: 0 }])).toEqual([]);
  });
  it.each([
    ['a link', [root, { path: 'dist', type: 'SymbolicLink', size: 0 }], /dist is a SymbolicLink/],
    ['a path outside', [root, file('../x')], /outside/],
    ['a project in a folder', [file('project/package.json')], /package\.json at the top/],
    ['too many files', [root, ...Array.from({ length: 10_000 }, (_, n) => file(`${n}`))], /10000/],
    ['too much', [root, file('big', 200 * 1024 * 1024)], /200 MB/],
  ])('refuses %s', (_name, entries, message) => {
    expect(archiveErrors(entries).join()).toMatch(message);
  });
});

describe('indexErrors', () => {
  const index = (templates) => ({ eldra: { templates } });
  it('wants the index to list exactly the templates there are', () => {
    expect(indexErrors(index(['@eldrajs/template-shop']), ['@eldrajs/template-shop'])).toEqual([]);
    expect(indexErrors(index([]), ['@eldrajs/template-shop']).join()).toMatch(/not list/);
    expect(indexErrors(index(['@eldrajs/template-gone']), []).join()).toMatch(/no template/);
    expect(indexErrors({}, []).join()).toMatch(/eldra\.templates/);
  });
});

describe('publishedPackage', () => {
  it('names the commit and the breakpoints, and leaves out what only this repository knows', () => {
    const published = publishedPackage(pkg(), 'a'.repeat(40), { tablet: 768, normal: 1024 });
    expect(published.eldra.template).toMatchObject({
      id: 'shop',
      commit: 'a'.repeat(40),
      breakpoints: { tablet: 768, normal: 1024 },
    });
    expect(published.eldra.template).not.toHaveProperty('source');
    expect(published).not.toHaveProperty('scripts');
    expect(published.repository).toEqual({ url: 'git+https://example.test' });
  });
});

describe('copiedIntoTemplate', () => {
  it.each([
    'test/pages/home.spec.ts',
    'stories/pages/home.stories.ts',
    '.storybook/main.ts',
    '.github/workflows/eldra-deploy.yml',
    '.gitlab-ci.yml',
    'bitbucket-pipelines.yml',
    'blocks/hero/__tests__/Block.spec.ts',
    'app/components/ui/UiImage.stories.ts',
    'scripts/previews.mjs',
    'vitest.config.ts',
    'README.md',
    'node_modules/a/index.js',
    '.eldra/previews/hero.png',
  ])('leaves out %s', (path) => {
    expect(copiedIntoTemplate(path)).toBe(false);
  });
  it.each([
    'app/app.vue',
    'blocks/hero/block.json',
    'blocks/hero/mock.json',
    'blocks/hero/preview.png',
    'pages/home.page.json',
    'nuxt.config.ts',
    '.eldra/manifest.json',
  ])('keeps %s', (path) => {
    expect(copiedIntoTemplate(path)).toBe(true);
  });
});

describe('buildDependenciesOnly', () => {
  it('keeps what a build needs and makes the kit packages exact', () => {
    const built = buildDependenciesOnly({
      scripts: { generate: 'nuxi generate', test: 'vitest run', storybook: 'x' },
      dependencies: { nuxt: '^4.7.1', '@eldrajs/ui': '^0.3.54' },
      devDependencies: {
        vitest: '^5.0.0',
        tailwindcss: '^4.1.14',
        '@eldrajs/theme-cli': '^0.2.39',
      },
    });
    expect(built).toEqual({
      scripts: { generate: 'nuxi generate' },
      dependencies: { nuxt: '^4.7.1', '@eldrajs/ui': '0.3.54' },
      devDependencies: { tailwindcss: '^4.1.14', '@eldrajs/theme-cli': '0.2.39' },
    });
  });
});

describe('patchRefusals', () => {
  const manifest = (fields, extra = {}) => ({
    blocks: [{ apiId: 'hero', name: 'Hero', version: 1, fields, ...extra }],
  });
  const title = { fieldId: 'title', type: 'string', name: 'Title', helpText: 'Say it' };

  it('lets a fix change words, pictures and starting content', () => {
    expect(
      patchRefusals(
        manifest([title], { mock: { title: 'a' } }),
        manifest([{ ...title, name: 'Heading', helpText: 'x' }], { mock: { title: 'b' } })
      )
    ).toEqual([]);
  });
  it('names a block a fix added, removed or changed', () => {
    const before = manifest([title]);
    expect(patchRefusals(before, manifest([{ ...title, type: 'text' }]))).toEqual(['hero changed']);
    expect(patchRefusals(before, { blocks: [] })).toEqual(['hero removed']);
    expect(patchRefusals({ blocks: [] }, before)).toEqual(['hero added']);
  });

  const theme = (change = {}) => ({
    ...manifest([title], {
      groups: [{ groupId: 'main', name: 'Main' }],
      slots: [{ id: 'items', name: 'Items', maxItems: 3 }],
      migrations: [{ version: 2, convertToLink: [{ from: 'href', to: 'link', label: 'text' }] }],
    }),
    tokens: { colors: { primary: { value: '#000' } }, containers: { wide: { value: '80rem' } } },
    breakpoints: { tablet: 768, normal: 1024 },
    templates: [{ routePattern: '/' }],
    templateRoles: { header: { apiId: 'hero', data: {} } },
    pageSeeds: [{ slug: 'cart' }],
    formSeeds: [{ key: 'contact' }],
    dataTypeSeeds: [{ key: 'pet' }],
    ...change,
  });
  const block = (change) => ({ blocks: [{ ...theme().blocks[0], ...change }] });

  it('takes the same release, whatever order its keys are in', () => {
    const reversed = Object.fromEntries(Object.entries(theme()).reverse());
    expect(patchRefusals(theme(), reversed)).toEqual([]);
    const other = { containers: { wide: {} }, colors: { primary: { value: '#fff' } } };
    expect(patchRefusals(theme(), theme({ tokens: other }))).toEqual([]);
  });

  it.each([
    ['a block version', block({ version: 2 }), 'hero changed'],
    ['a group', block({ groups: [{ groupId: 'other', name: 'Main' }] }), 'hero changed'],
    ['a slot', block({ slots: [{ id: 'items', maxItems: 4 }] }), 'hero changed'],
    [
      "a migration's field, whose key is the name of a word elsewhere",
      block({
        migrations: [{ version: 2, convertToLink: [{ from: 'href', to: 'link', label: 'title' }] }],
      }),
      'hero changed',
    ],
    [
      'a token added',
      { tokens: { colors: { primary: {}, accent: {} }, containers: { wide: {} } } },
      'token colors/accent added',
    ],
    ['a token removed', { tokens: { colors: { primary: {} } } }, 'token containers/wide removed'],
    ['a breakpoint', { breakpoints: { tablet: 800, normal: 1024 } }, 'breakpoints changed'],
    ['breakpoints it does not say', { breakpoints: undefined }, 'breakpoints changed'],
    ['a template', { templates: [] }, 'templates changed'],
    ['a role', { templateRoles: undefined }, 'templateRoles changed'],
    ['a page seed', { pageSeeds: [{ slug: 'cart' }, { slug: 'help' }] }, 'pageSeeds changed'],
    ['a form seed', { formSeeds: [{ key: 'contact', name: 'x' }] }, 'formSeeds changed'],
    ['a data type', { dataTypeSeeds: undefined }, 'dataTypeSeeds changed'],
  ])('refuses %s', (_name, change, refusal) => {
    expect(patchRefusals(theme(), theme(change))).toEqual([refusal]);
  });
});
