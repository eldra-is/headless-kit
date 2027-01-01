// The form of a template's demo data (`templates/<id>/demo`), written down for its readers in
// `templates/northwind/README.md`: change the two together. Pure, like templateFormat.mjs.

const FORMAT_VERSION = 1;
const KEY = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const LOCALE = /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})+$/;
const SKU = /^DEMO-[A-Z0-9]+(-[A-Z0-9]+)*$/;
/** The currencies Core offers demo data in. Prices are in minor units; ISK has none. */
const CURRENCIES = ['ISK', 'EUR', 'USD', 'GBP', 'DKK', 'SEK', 'NOK'];
const OPTION_KINDS = ['none', 'color', 'custom'];
const MAX_IMAGES = 18;
const MAX_IMAGE_BYTES = 512 * 1024;
const MAX_PAGE_SEEDS = 16;
const MAX_DOC_BYTES = 64 * 1024;
const DOC_NODES = new Set([
  'doc',
  'paragraph',
  'heading',
  'text',
  'bulletList',
  'orderedList',
  'listItem',
  'table',
  'tableRow',
  'tableHeader',
  'tableCell',
  'hardBreak',
]);
const DOC_MARKS = new Set(['bold', 'italic']);

/** What an `assetId` of `seeds.json` starts with until the photo has been imported. */
const PHOTO = 'demo-photo:';

const isRecord = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
const list = (value) => (Array.isArray(value) ? value : []);

/** What is wrong with a `catalog.json`; `images` are the files beside it, `{ name, bytes }`. */
export function catalogErrors(catalog, images, credits) {
  const errors = [];
  const say = (at, message) => errors.push(`demo/catalog.json: ${at} ${message}`);
  if (catalog.formatVersion !== FORMAT_VERSION) say('formatVersion', `must be ${FORMAT_VERSION}`);
  const locales = list(catalog.locales);
  if (locales.length === 0 || !locales.every((locale) => LOCALE.test(locale))) {
    say('locales', 'must list locale tags');
  }
  if (JSON.stringify(catalog.currencies) !== JSON.stringify(CURRENCIES)) {
    say('currencies', `must be ${CURRENCIES.join(', ')}`);
  }

  const texts = (at, value, limit) => {
    const good =
      isRecord(value) &&
      Object.keys(value).length === locales.length &&
      locales.every((locale) => {
        const text = value[locale];
        return (
          typeof text === 'string' &&
          text.trim() !== '' &&
          !/[\r\n]/.test(text) &&
          [...text].length <= limit
        );
      });
    if (!good) say(at, `needs one line of at most ${limit} characters in ${locales.join(' and ')}`);
  };
  const known = (at, only, value) => {
    for (const key of Object.keys(value)) {
      if (!only.includes(key)) say(`${at}.${key}`, 'is not part of the format');
    }
  };

  // Core makes an id of a key alone, so no two things in the catalogue may share one. A photo gets its
  // id from the asset library.
  const keys = new Set();
  const slugs = new Set();
  const skus = new Set();
  const members = (kind) => new Set(list(catalog[kind]).map(({ key }) => key));
  const each = (kind, only, check) =>
    list(catalog[kind]).forEach((item) => {
      const at = `${kind}/${item.key}`;
      known(at, ['key', ...only], item);
      if (!KEY.test(item.key ?? '')) say(at, 'has no key of lowercase words');
      const name = kind === 'images' ? `images/${item.key}` : item.key;
      if (keys.has(name)) say(at, 'has a key something else has');
      keys.add(name);
      if (only.includes('slug')) {
        if (!KEY.test(item.slug ?? '') || !item.slug.startsWith('demo-')) {
          say(at, 'needs a slug that starts with demo-');
        }
        if (slugs.has(`${kind}/${item.slug}`)) say(at, 'has the slug of another');
        slugs.add(`${kind}/${item.slug}`);
      }
      check(item, at);
    });
  const refers = (at, kind, wanted) => {
    if (!members(kind).has(wanted)) say(at, `names ${kind}/${wanted}, which is not there`);
  };
  known(
    'it',
    [
      'formatVersion',
      'locales',
      'currencies',
      'images',
      'brands',
      'categories',
      'products',
      'collections',
    ],
    catalog
  );

  const files = new Map(images.map(({ name, bytes }) => [`images/${name}`, bytes]));
  each('images', ['file', 'altText'], ({ file, altText }, at) => {
    texts(`${at}.altText`, altText, 300);
    const bytes = files.get(file);
    if (bytes === undefined) return say(at, `has no file ${file}`);
    files.delete(file);
    if (bytes.toString('latin1', 0, 4) !== 'RIFF' || bytes.toString('latin1', 8, 12) !== 'WEBP') {
      say(at, 'is not a WebP image');
    }
    if (bytes.length > MAX_IMAGE_BYTES) say(at, 'is larger than 512 KB');
    const credit = credits.split('\n').find((line) => line.includes(`\`${file.slice(7)}\``));
    if (!credit?.includes('CC0 1.0')) say(at, 'has no CC0 1.0 line in CREDITS.md');
  });
  if (list(catalog.images).length > MAX_IMAGES) say('images', `are more than ${MAX_IMAGES}`);
  for (const file of files.keys()) say(file, 'is in no entry of images');

  each('brands', ['slug', 'name', 'description', 'image'], (brand, at) => {
    if (typeof brand.name !== 'string' || brand.name.trim() === '') say(at, 'needs a name');
    texts(`${at}.description`, brand.description, 500);
    if (brand.image !== undefined) refers(at, 'images', brand.image);
  });
  each('categories', ['slug', 'title', 'description', 'image'], (category, at) => {
    texts(`${at}.title`, category.title, 100);
    texts(`${at}.description`, category.description, 500);
    if (category.image !== undefined) refers(at, 'images', category.image);
  });
  each(
    'products',
    [
      'slug',
      'title',
      'description',
      'descriptionDoc',
      'brand',
      'categories',
      'weightGrams',
      'images',
      'options',
      'variants',
    ],
    (product, at) => {
      texts(`${at}.title`, product.title, 100);
      texts(`${at}.description`, product.description, 1000);
      if (product.descriptionDoc !== undefined) {
        for (const error of docErrors(product.descriptionDoc, locales)) {
          say(`${at}.descriptionDoc`, error);
        }
      }
      if (product.brand !== undefined) refers(at, 'brands', product.brand);
      if (list(product.categories).length === 0) say(at, 'needs a category');
      for (const key of list(product.categories)) refers(at, 'categories', key);
      if (list(product.images).length === 0) say(at, 'needs a photo');
      for (const key of list(product.images)) refers(at, 'images', key);
      if (!isWhole(product.weightGrams, 1)) say(at, 'needs weightGrams');
      checkOptions(product, at);
    }
  );
  each('collections', ['slug', 'title', 'description', 'image', 'products'], (collection, at) => {
    texts(`${at}.title`, collection.title, 100);
    texts(`${at}.description`, collection.description, 500);
    if (collection.image !== undefined) refers(at, 'images', collection.image);
    if (list(collection.products).length === 0) say(at, 'needs a product');
    for (const key of list(collection.products)) refers(at, 'products', key);
  });

  function checkOptions(product, at) {
    const options = list(product.options);
    for (const option of options) {
      const name = `${at}/${option.key}`;
      known(name, ['key', 'kind', 'name', 'values'], option);
      if (!KEY.test(option.key ?? '')) say(name, 'has no key of lowercase words');
      if (!OPTION_KINDS.includes(option.kind)) say(name, `needs a kind of ${OPTION_KINDS}`);
      texts(`${name}.name`, option.name, 64);
      for (const value of list(option.values)) {
        known(`${name}/${value.key}`, ['key', 'name', 'swatch'], value);
        if (!KEY.test(value.key ?? '')) say(name, 'has a value with no key of lowercase words');
        texts(`${name}/${value.key}.name`, value.name, 64);
        if ((option.kind === 'color') !== /^#[0-9a-f]{6}$/.test(value.swatch ?? '')) {
          say(`${name}/${value.key}`, 'has a swatch when its option is a colour, and only then');
        }
      }
    }
    const combinations = options.reduce(
      (all, { key, values }) =>
        all.flatMap((chosen) => list(values).map((value) => ({ ...chosen, [key]: value.key }))),
      [{}]
    );
    const wanted = combinations.map((chosen) => JSON.stringify(chosen)).sort();
    const given = list(product.variants)
      .map((variant) => JSON.stringify(variant.options))
      .sort();
    if (JSON.stringify(wanted) !== JSON.stringify(given)) {
      say(at, 'needs one variant for each combination of its option values, in option order');
    }
    for (const variant of list(product.variants)) {
      const name = `${at}/${variant.sku}`;
      known(name, ['sku', 'options', 'prices', 'compareAtPrices', 'stock'], variant);
      if (!SKU.test(variant.sku ?? '') || variant.sku.length > 64) {
        say(name, 'needs a SKU that starts with DEMO-');
      }
      if (skus.has(variant.sku)) say(name, 'has the SKU of another');
      skus.add(variant.sku);
      if (!isWhole(variant.stock, 0)) say(name, 'needs a stock of 0 or more');
      if (!isPriceList(variant.prices)) say(name, 'needs a price in every currency');
      const before = variant.compareAtPrices;
      if (
        before !== undefined &&
        !(isPriceList(before) && CURRENCIES.every((code) => before[code] > variant.prices?.[code]))
      ) {
        say(name, 'needs compareAtPrices above its prices in every currency');
      }
    }
  }
  return errors;
}

/** What is wrong with a formatted description: a document per language, of what an editor writes. */
function docErrors(docs, locales) {
  if (!isRecord(docs) || Object.keys(docs).sort().join() !== [...locales].sort().join()) {
    return [`needs a document in ${locales.join(' and ')}`];
  }
  const errors = new Set();
  const check = (node) => {
    if (!isRecord(node) || !DOC_NODES.has(node.type)) {
      errors.add(`has a ${node?.type ?? 'part'}, which a demo description cannot have`);
      return;
    }
    if (node.type === 'text' && (typeof node.text !== 'string' || node.text === '')) {
      errors.add('has a text with nothing in it');
    }
    for (const mark of list(node.marks)) {
      if (!DOC_MARKS.has(mark?.type)) errors.add(`has the mark ${mark?.type}`);
    }
    for (const child of list(node.content)) check(child);
  };
  for (const doc of Object.values(docs)) {
    if (doc?.type !== 'doc' || list(doc.content).length === 0) errors.add('is not a document');
    check(doc);
    if (Buffer.byteLength(JSON.stringify(doc)) > MAX_DOC_BYTES) errors.add('is larger than 64 KB');
  }
  return [...errors];
}

const isWhole = (value, least) => Number.isSafeInteger(value) && value >= least;
const isPriceList = (prices) =>
  isRecord(prices) &&
  Object.keys(prices).length === CURRENCIES.length &&
  CURRENCIES.every((code) => isWhole(prices[code], 1));

/** What is wrong with a `seeds.json`, beyond what the theme scan says of the seeds themselves. */
export function seedErrors(seeds, catalog) {
  const errors = [];
  const say = (message) => errors.push(`demo/seeds.json: ${message}`);
  const parts = ['formatVersion', 'templates', 'templateRoles', 'pageSeeds'];
  const wanted = [...parts, 'contentPages', 'pageTitles'];
  for (const key of Object.keys(seeds)) if (!wanted.includes(key)) say(`${key} is not its own`);
  if (seeds.formatVersion !== FORMAT_VERSION) say(`formatVersion must be ${FORMAT_VERSION}`);

  const slugs = list(seeds.pageSeeds).map(({ slug }) => slug);
  if (slugs.length > MAX_PAGE_SEEDS) say(`more than ${MAX_PAGE_SEEDS} page seeds`);
  for (const slug of list(seeds.contentPages)) {
    if (!slugs.includes(slug)) say(`contentPages names ${slug}, which has no page seed`);
  }
  for (const slug of slugs) {
    const titles = seeds.pageTitles?.[slug];
    if (!list(catalog.locales).every((locale) => typeof titles?.[locale] === 'string')) {
      say(`pageTitles has not every language of ${slug}`);
    }
  }

  const photos = new Set(list(catalog.images).map(({ key }) => key));
  const paths = new Set(['/', ...slugs.map((slug) => `/${slug}`)]);
  for (const kind of ['products', 'categories', 'collections']) {
    for (const { slug } of list(catalog[kind])) paths.add(`/${kind}/${slug}`);
  }
  walk(seeds, (value, key, holder) => {
    if (typeof value !== 'string') return;
    if (value.startsWith(PHOTO)) {
      if (key !== 'assetId') say(`${value} stands outside an assetId`);
      if (!photos.has(value.slice(PHOTO.length))) say(`${value} is no photo of catalog.json`);
    }
    // `routePattern` is a pattern, not a link, and a link may lead to a part of a page.
    if (key !== 'routePattern' && value.startsWith('/') && !paths.has(value.split('#')[0])) {
      say(`${value} leads nowhere on the demo site`);
    }
    const kinds = { collection: 'collections', product: 'products' };
    const kind = kinds[holder._type];
    if (key === 'slug' && kind && !paths.has(`/${kind}/${value}`)) {
      say(`${holder._type} ${value} is not in catalog.json`);
    }
  });
  return errors;
}

function walk(value, visit) {
  if (typeof value !== 'object' || value === null) return;
  for (const [key, member] of Object.entries(value)) {
    visit(member, key, value);
    walk(member, visit);
  }
}

/**
 * The seeds with every photo in place: a placeholder becomes the imported photo's asset id, and the
 * media value of a photo that is not in `assetIds` is taken out. What import-service does in Core.
 */
export function fillPhotos(value, assetIds) {
  if (Array.isArray(value)) return value.map((item) => fillPhotos(item, assetIds));
  if (!isRecord(value)) return value;
  const filled = {};
  for (const [key, member] of Object.entries(value)) {
    const photo = isRecord(member) ? photoOf(member.assetId) : null;
    if (photo === null) filled[key] = fillPhotos(member, assetIds);
    else if (assetIds[photo]) filled[key] = { ...member, assetId: assetIds[photo] };
  }
  return filled;
}

function photoOf(assetId) {
  return typeof assetId === 'string' && assetId.startsWith(PHOTO)
    ? assetId.slice(PHOTO.length)
    : null;
}
