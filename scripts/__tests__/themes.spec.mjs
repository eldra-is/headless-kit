import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { carryBlock, usedTexts, writeTemplate, writeTheme } from '../lib/newTheme.mjs';
import { provenPages } from '../lib/packTemplate.mjs';
import {
  filesUnder,
  readSettings,
  sharedDrift,
  sharedFiles,
  writeShared,
} from '../lib/sharedFiles.mjs';
import { copiedIntoTemplate, templateErrors } from '../lib/templateFormat.mjs';
import { STARTER, themeDirs, themeIds, themeName } from '../lib/themes.mjs';
import { reachedThemes } from '../lib/themeScope.mjs';

const made = [];
const scratch = () => {
  made.push(mkdtempSync(join(tmpdir(), 'kit-theme-')));
  return made.at(-1);
};
afterEach(() => made.splice(0).forEach((dir) => rmSync(dir, { recursive: true, force: true })));

const write = (dir, path, content) => {
  mkdirSync(dirname(join(dir, path)), { recursive: true });
  writeFileSync(join(dir, path), typeof content === 'string' ? content : JSON.stringify(content));
};
const read = (dir, path) => readFileSync(join(dir, path), 'utf8');
const readJson = (dir, path) => JSON.parse(read(dir, path));

describe('the themes', () => {
  it('are every folder of examples/ with blocks, the starter first', () => {
    const examples = scratch();
    for (const path of ['theme-b/blocks', 'theme-a/blocks', 'node-script', 'theme-c']) {
      mkdirSync(join(examples, path), { recursive: true });
    }
    expect(themeIds(examples)).toEqual(['a', 'b']);
    expect(themeDirs()[0]).toBe(STARTER);
  });

  it('are named so that no package of the kit has the name', () => {
    expect(themeName('core')).toBe('core-theme');
  });
});

describe('which themes a change reaches', () => {
  const ids = ['hotel', 'news'];

  it.each([
    [['examples/theme-hotel/blocks/room/Block.vue'], ['hotel'], false],
    [['templates/news/template.json', 'docs/ui.md'], ['news'], false],
    [['docs/ui.md'], [], false],
    [['packages/ui/src/index.ts'], ids, true],
    [['examples/starter-nuxt/app/seeds.ts'], ids, true],
    [['scripts/theme-shared/manifest.mjs'], ids, true],
  ])('%j reaches %j', (changed, reached, fresh) => {
    expect(reachedThemes(ids, changed)).toEqual({ ids: reached, fresh });
  });
});

describe('the shared files', () => {
  const themeWith = (settings) => {
    const dir = scratch();
    write(dir, 'theme-shared.json', settings);
    writeShared(dir);
    return dir;
  };
  const wrong = (dir) => sharedDrift(dir).map(({ path, wrong: why }) => `${path} ${why}`);

  it('are written as they are, and a second time there is nothing to do', () => {
    const dir = themeWith({ shop: true });
    expect(wrong(dir)).toEqual([]);
    expect(writeShared(dir)).toEqual([]);
    expect(read(dir, 'app/seeds.ts')).toBe(read(STARTER, 'app/seeds.ts'));
  });

  it('may not differ, nor be missing', () => {
    const dir = themeWith({ shop: false });
    write(dir, 'app/seeds.ts', 'changed');
    rmSync(join(dir, 'nuxt.config.ts'));
    expect(wrong(dir).sort()).toEqual(['app/seeds.ts differs', 'nuxt.config.ts is missing']);
  });

  it('may differ where the theme says why', () => {
    const dir = themeWith({ shop: false });
    write(dir, 'app/seeds.ts', 'changed');
    write(dir, 'theme-shared.json', { shop: false, own: { 'app/seeds.ts': 'because' } });
    expect(wrong(dir)).toEqual([]);
    expect(writeShared(dir)).toEqual([]);
  });

  it('refuse an exception that is none, and one without a reason', () => {
    const dir = themeWith({ shop: false });
    write(dir, 'theme-shared.json', { shop: false, own: { 'app/icons.ts': 'mine' } });
    expect(wrong(dir)).toEqual([
      'app/icons.ts is no shared file, so theme-shared.json need not name it',
    ]);
    write(dir, 'theme-shared.json', { shop: false, own: { 'app/seeds.ts': ' ' } });
    expect(() => readSettings(dir)).toThrow('own must say why');
  });

  it('leave nothing of a shop in a theme without one', () => {
    const dir = themeWith({ shop: false });
    expect(filesUnder(join(dir, 'app', 'storefront'))).not.toContain('gateway.ts');
    write(dir, 'app/storefront/cart.ts', 'left');
    expect(wrong(dir)).toEqual(['app/storefront/cart.ts is the shop’s, and this theme has none']);
    writeShared(dir);
    expect(wrong(dir)).toEqual([]);
  });

  it('take the version for a theme without a shop, where there is one', () => {
    const [shop, site] = [true, false].map((has) =>
      sharedFiles({ shop: has, carry: [] }).get('app/app.vue')
    );
    expect(shop).toBe(join(STARTER, 'app/app.vue'));
    expect(read(dirname(site), 'app.vue')).not.toMatch(/cart/i);
  });

  it('carry a block of the starter, but for its example content, picture and tests', () => {
    const carried = [...sharedFiles({ shop: true, carry: ['blocks/cart'] }).keys()].filter((path) =>
      path.startsWith('blocks/')
    );
    expect(carried).toContain('blocks/cart/Block.vue');
    expect(carried.filter((path) => /mock|preview|__tests__/.test(path))).toEqual([]);
    expect(() => sharedFiles({ shop: true, carry: ['blocks/none'] })).toThrow('blocks/none');
  });
});

describe('a new theme', () => {
  const begin = (shop) => {
    const dir = join(scratch(), 'theme-sample');
    writeTheme(dir, { id: 'sample', shop });
    return dir;
  };

  it.each([true, false])('has its shared files, with a shop: %s', (shop) => {
    const dir = begin(shop);
    expect(sharedDrift(dir)).toEqual([]);
    expect(readJson(dir, 'package.json')).toMatchObject({
      name: 'sample-theme',
      eldra: { themeId: 'sample' },
    });
  });

  it.each([true, false])(
    'says nothing of Northwind in what is its own, with a shop: %s',
    (shop) => {
      const dir = begin(shop);
      const shared = sharedFiles(readSettings(dir));
      const own = filesUnder(dir).filter((path) => !shared.has(path));
      expect(own.length).toBeGreaterThan(15);
      const named = own.filter((path) =>
        /northwind|knitwear|ceramic|#1e4646/i.test(read(dir, path))
      );
      expect(named).toEqual([]);
    }
  );

  it('has a page for a shop only with a shop', () => {
    const pages = (dir) => filesUnder(join(dir, 'pages'));
    expect(pages(begin(false))).toEqual(['home.page.json']);
    expect(pages(begin(true))).toContain('cart.page.json');
  });

  it('is not written over one that is there', () => {
    const dir = begin(false);
    expect(() => writeTheme(dir, { id: 'sample', shop: false })).toThrow('is there already');
  });

  it.each([true, false])('comes with a template of the right form, with a shop: %s', (shop) => {
    const dir = join(scratch(), 'sample');
    writeTemplate(dir, { id: 'sample', shop });
    const template = readJson(dir, 'template.json');
    expect(templateErrors(template)).toEqual([]);
    expect(template.features).toEqual(shop ? ['ECOMMERCE'] : []);
  });
});

it('a theme takes the texts its code names, and those it puts a name together for', () => {
  const dir = scratch();
  write(dir, 'blocks/a/Block.vue', "t('cart.title'); t(`order.status.${state}`)");
  const catalogue = {
    cart: { title: 'Cart', empty: 'Empty' },
    order: { status: { paid: 'Paid' }, title: 'Order' },
    ui: { close: 'Close' },
  };
  expect(usedTexts(catalogue, dir)).toEqual({
    cart: { title: 'Cart' },
    order: { status: { paid: 'Paid' } },
    ui: { close: 'Close' },
  });
});

describe('a block taken from the starter', () => {
  const dir = () => {
    const theme = join(scratch(), 'theme-sample');
    writeTheme(theme, { id: 'sample', shop: false });
    return theme;
  };

  it('comes with the texts and icons it needs, and stays the starter’s', () => {
    const theme = dir();
    const own = { ...readJson(theme, 'i18n/is-IS.json'), loading: 'Augnablik' };
    write(theme, 'i18n/is-IS.json', own);
    carryBlock(theme, 'newsletter');
    expect(sharedDrift(theme)).toEqual([]);
    expect(readSettings(theme).carry).toEqual(['blocks/newsletter']);
    const texts = readJson(theme, 'i18n/is-IS.json');
    expect(texts.newsletter).toBeDefined();
    expect(texts.loading).toBe('Augnablik');
    const { icon } = readJson(theme, 'blocks/newsletter/block.json');
    expect(read(theme, 'app/icons.ts').split(`/${icon}.svg?raw`)).toHaveLength(2);
  });

  it('is refused when it sells and the theme does not, or the theme has one of its own', () => {
    const theme = dir();
    expect(() => carryBlock(theme, 'cart')).toThrow('reads the store');
    expect(() => carryBlock(theme, 'footer')).toThrow('of its own');
    expect(() => carryBlock(theme, 'none')).toThrow('no block none');
  });
});

describe('the pages that prove a build', () => {
  const pageSeeds = [{ slug: 'about' }];

  it('are the front page and the pages the theme seeds', () => {
    expect(provenPages({ pageSeeds }, { features: [] }, { productPath: null })).toEqual([
      '.',
      '/about',
    ]);
  });

  it('have a product only where the template needs a shop', () => {
    const shop = { features: ['ECOMMERCE'] };
    expect(provenPages({}, shop, { productPath: '/products/mug' })).toEqual(['.', '/products/mug']);
    expect(() => provenPages({}, shop, { productPath: null })).toThrow('has no shop');
    expect(() => provenPages({}, { features: [] }, { productPath: '/products/mug' })).toThrow(
      'has a shop'
    );
  });
});

it('the note of what a theme shares is no part of its template', () => {
  expect(copiedIntoTemplate('theme-shared.json')).toBe(false);
  expect(copiedIntoTemplate('app/seeds.ts')).toBe(true);
});
