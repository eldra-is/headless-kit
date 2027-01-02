// What the demo data puts on a new shop's pages, in English: the theme's sample pages
// (`examples/theme-fashion/pages/`) as they are, leading to the demo's own catalogue and with its
// photos. `scripts/build-demo-seeds.mjs` writes `demo/seeds.json` from this and from the Icelandic in
// `demo/strings/is-IS.json`.
import { readFileSync } from 'node:fs';
import {
  starterPages,
  starterTemplateRoles,
  starterTemplates,
} from '../../examples/theme-fashion/app/templates.ts';

/** A sample page names a product, a category or a collection by the path the theme's demo shop has it under. */
function forDemo(value, key) {
  if (Array.isArray(value)) {
    return value.map((item) => forDemo(item)).filter((item) => item !== undefined);
  }
  if (typeof value === 'object' && value !== null) {
    if (value.assetId !== undefined) return photo(value);
    if (value._type === 'collection') return { ...value, slug: `demo-${value.slug}` };
    // A seed can name a collection and no product: the outfit takes its pieces from one instead.
    if (value._type !== undefined) return undefined;
    return Object.fromEntries(
      Object.entries(value)
        .map(([name, member]) => [name, forDemo(member, name)])
        .filter(([, member]) => member !== undefined)
    );
  }
  return key === 'url' && typeof value === 'string' ? demoPath(value) : value;
}
const photo = ({ url, framing }) => ({
  assetId: `demo-photo:${/([^/]+)\.webp$/.exec(url)[1]}`,
  ...(framing ? { framing } : {}),
});
const demoPath = (path) =>
  path.replace(/^\/(products|categories|collections)\/(?:.+\/)?([^/]+)$/, '/$1/demo-$2');

function blocksOf(name) {
  const file = new URL(`../../examples/theme-fashion/pages/${name}.page.json`, import.meta.url);
  return JSON.parse(readFileSync(file, 'utf8')).blocks.map((block) => ({
    ...block,
    data: forDemo(block.data),
  }));
}
const OUTFIT = { _type: 'collection', slug: 'demo-the-look' };
const home = blocksOf('home').map((block) =>
  block.apiId === 'outfit' ? { ...block, data: { ...block.data, collection: OUTFIT } } : block
);
const dataOf = (apiId) => home.find((block) => block.apiId === apiId).data;

/** A template shows the product or the list of its own address. */
const OWN_ADDRESS = { 'product-detail': ['productHandle'], 'collection-grid': ['collection'] };
/** What says more with the demo shop behind it. */
const FILLED = [
  'hero',
  'product-carousel',
  'statement',
  'lookbook',
  'shop-info',
  'collection-grid',
  'product-detail',
  'rich-text',
];
/** The shop writes its own terms: the demo says nothing in its name there. */
const UNTOUCHED = ['terms'];

function filled(seed, name) {
  if (UNTOUCHED.includes(name)) return seed;
  const sample = blocksOf(name);
  return {
    ...seed,
    blocks: seed.blocks.map((block, at) => {
      if (!FILLED.includes(block.apiId)) return block;
      const nth = seed.blocks.slice(0, at).filter(({ apiId }) => apiId === block.apiId).length;
      const data = { ...sample.filter(({ apiId }) => apiId === block.apiId)[nth].data };
      for (const field of OWN_ADDRESS[block.apiId] ?? []) delete data[field];
      // The title of a page is the theme's own, which every language has already.
      return { ...block, data: block.apiId === 'hero' ? { ...data, heading: '' } : data };
    }),
  };
}

/** The demo's seeds as a theme declares them (`eldra.templates`, `eldra.templateRoles`). */
export function demoContent() {
  const { header, footer } = starterTemplateRoles();
  return {
    templates: [
      ...starterTemplates().map((seed) =>
        seed.schemaApiId === 'home'
          ? {
              ...seed,
              blocks: home.filter(({ apiId }) => !['navigation', 'footer'].includes(apiId)),
            }
          : filled(seed, seed.schemaApiId.replace('catalog:', ''))
      ),
      ...starterPages().map((seed) => filled(seed, seed.page.slug)),
    ],
    templateRoles: {
      header: { ...header, data: dataOf('navigation') },
      footer: { ...footer, data: dataOf('footer') },
    },
    // Every page is the theme's own, and stays when the demo data is taken away.
    contentPages: [],
  };
}
