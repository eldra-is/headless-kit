import { describe, expect, it } from 'vitest';
import {
  buildDependenciesOnly,
  copiedIntoTemplate,
  lookErrors,
  patchRefusals,
  pictureErrors,
  publishedTemplate,
  templateErrors,
  tooManyTemplates,
} from '../lib/templateFormat.mjs';

const template = (change = {}) => ({
  formatVersion: 1,
  id: 'shop',
  version: '1.0.0',
  themeId: 'shop',
  source: '../../examples/starter-nuxt',
  ready: false,
  name: { 'is-IS': 'Búð', 'en-US': 'Shop' },
  description: { 'is-IS': 'Lýsing.', 'en-US': 'Text.' },
  languages: ['is-IS', 'en-US'],
  features: ['ECOMMERCE'],
  notes: { 'is-IS': 'Fyrsta.', 'en-US': 'First.' },
  ...change,
});

const shown = (id) => ({ id, picture: `picture-${id}.webp` });

describe('templateErrors', () => {
  it('accepts a template', () => {
    expect(templateErrors(template())).toEqual([]);
    expect(templateErrors(template({ demo: { products: 8, pages: 5 } }))).toEqual([]);
    expect(templateErrors(template({ demo: { products: 8, pages: 0 } }))).toEqual([]);
    expect(templateErrors(template({ demo: { products: 0, pages: 5 } }))).toEqual([]);
    expect(templateErrors(template({ id: 'a', withdrawn: ['0.9.0'] }))).toEqual([]);
    expect(templateErrors(template({ id: 'a'.repeat(40) }))).toEqual([]);
    expect(templateErrors(template({ looks: [shown('bold'), shown('calm')] }))).toEqual([]);
  });

  it.each([
    ['no id', { id: undefined }, /id/],
    ['an id that ends with a hyphen', { id: 'shop-' }, /id/],
    ['an id in capitals', { id: 'Shop' }, /id/],
    ['a long id', { id: 'a'.repeat(41) }, /id/],
    ['a version with more than three numbers', { version: '1.0.0-beta.1' }, /version/],
    ['no version', { version: undefined }, /version/],
    ['a commit written by hand', { commit: 'a'.repeat(40) }, /commit is written/],
    ['a theme id Core refuses', { themeId: 'My Shop' }, /themeId/],
    ['the starter id every init used to give', { themeId: 'starter' }, /themeId/],
    ['a reserved theme id', { themeId: 'catalog' }, /themeId/],
    ['another format', { formatVersion: 2 }, /formatVersion/],
    ['a withdrawn range', { withdrawn: ['1.x'] }, /withdrawn/],
    ['a version withdrawn twice', { withdrawn: ['1.0.0', '1.0.0'] }, /withdrawn/],
    ['no readiness', { ready: undefined }, /ready/],
    ['a name in one language only', { name: { 'en-US': 'Shop' } }, /name.*is-IS/],
    ['an empty text', { description: { 'is-IS': ' ', 'en-US': 'Text.' } }, /description.*is-IS/],
    ['a text over two lines', { notes: { 'is-IS': 'a\nb', 'en-US': 'c' } }, /notes.*is-IS/],
    ['a long name', { name: { 'is-IS': 'a'.repeat(81), 'en-US': 'b' } }, /name.*is-IS/],
    ['a language that is no locale', { languages: ['icelandic'] }, /languages/],
    ['a feature that is no feature', { features: ['shop'] }, /features/],
    ['a demo address that is not https', { demoUrl: 'http://x.test' }, /demoUrl/],
    ['demo data it does not count', { demo: { products: 8 } }, /demo/],
    ['a look twice', { looks: [shown('calm'), shown('calm')] }, /looks must list/],
    ['another picture name', { looks: [{ id: 'calm', picture: 'calm.webp' }] }, /looks must list/],
    ['a look with more', { looks: [{ ...shown('calm'), name: 'Calm' }] }, /looks must list/],
    ['a demo with nothing in it', { demo: { products: 0, pages: 0 } }, /demo/],
  ])('refuses %s', (_name, change, message) => {
    expect(templateErrors(template(change)).join('\n')).toMatch(message);
  });
});

describe('lookErrors', () => {
  it('asks for every look of the theme, and no other', () => {
    expect(lookErrors({}, [])).toEqual([]);
    expect(lookErrors({ looks: [shown('bold'), shown('calm')] }, ['bold', 'calm'])).toEqual([]);
    expect(lookErrors({}, ['bold', 'calm'])).toHaveLength(2);
    expect(lookErrors({ looks: [shown('bold')] }, ['bold', 'calm']).join()).toMatch(/have calm/);
    expect(lookErrors({ looks: [shown('bold')] }, []).join()).toMatch(/has bold, which.*not/);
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

describe('tooManyTemplates', () => {
  it('takes 50', () => {
    expect(tooManyTemplates(50)).toEqual([]);
    expect(tooManyTemplates(51).join()).toMatch(/50 templates/);
  });
});

describe('publishedTemplate', () => {
  it('names the commit and the breakpoints, and leaves out what only this repository knows', () => {
    const published = publishedTemplate(template({ withdrawn: ['0.9.0'] }), 'a'.repeat(40), {
      tablet: 768,
      normal: 1024,
    });
    expect(published).toMatchObject({
      id: 'shop',
      version: '1.0.0',
      commit: 'a'.repeat(40),
      breakpoints: { tablet: 768, normal: 1024 },
    });
    expect(published).not.toHaveProperty('source');
    expect(published).not.toHaveProperty('withdrawn');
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

  const looks = (ids, first = ids[0], more = {}) => ({
    default: first,
    looks: ids.map((id) => ({ id, name: { 'en-US': id }, ...more })),
  });
  it('lets a fix change what a look is called and its values', () => {
    const before = theme({ looks: looks(['bold', 'calm']) });
    const tokens = { colors: { primary: '#fff' } };
    const after = theme({
      looks: looks(['bold', 'calm'], 'bold', { name: { 'en-US': 'x' }, tokens }),
    });
    expect(patchRefusals(before, after)).toEqual([]);
  });
  it.each([
    [['bold', 'calm'], 'bold', ['bold', 'calm', 'loud'], 'bold', ['look loud added']],
    [['bold', 'calm', 'loud'], 'bold', ['bold', 'calm'], 'bold', ['look loud removed']],
    [['bold', 'calm'], 'bold', ['bold', 'calm'], 'calm', ['default look changed']],
  ])('refuses a fix from %j (%s) to %j (%s)', (from, first, to, last, refusals) => {
    const change = [theme({ looks: looks(from, first) }), theme({ looks: looks(to, last) })];
    expect(patchRefusals(...change)).toEqual(refusals);
  });
  it('refuses looks a fix brings or takes away', () => {
    const having = theme({ looks: looks(['bold', 'calm']) });
    expect(patchRefusals(theme(), having)).toEqual([
      'look bold added',
      'look calm added',
      'default look changed',
    ]);
    expect(patchRefusals(having, theme())).toHaveLength(3);
  });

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
