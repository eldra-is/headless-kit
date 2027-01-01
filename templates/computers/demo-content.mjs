// What the demo data puts on a new shop's pages, in English: the theme's sample pages
// (`examples/theme-computers/pages/`) as they are, leading to the demo's own catalogue and with its
// photos. `scripts/build-demo-seeds.mjs` writes `demo/seeds.json` from this and from the Icelandic in
// `demo/strings/is-IS.json`.
import { readFileSync } from 'node:fs';
import {
  starterPages,
  starterTemplateRoles,
  starterTemplates,
} from '../../examples/theme-computers/app/templates.ts';

/** Sub-categories of the theme's own demo shop that hold nothing here. */
const EMPTY = /\/(bags-and-charging|cases|chargers|memory|drives|network)$/;
/** The demo has a category and a list of products of this name, and no two things share a key. */
const COLLECTION_SLUGS = { sound: 'all-sound' };

/** A sample page names a product, a category or a collection by the path the theme's demo shop has it under. */
function forDemo(value, key) {
  if (Array.isArray(value)) {
    return value.filter((item) => !EMPTY.test(item?.url ?? '')).map((item) => forDemo(item));
  }
  if (typeof value === 'object' && value !== null) {
    if (value.assetId !== undefined) return photo(value.url);
    if (value._type === 'collection') {
      return { ...value, slug: `demo-${COLLECTION_SLUGS[value.slug] ?? value.slug}` };
    }
    return Object.fromEntries(
      Object.entries(value).map(([name, member]) => [name, forDemo(member, name)])
    );
  }
  return key === 'url' && typeof value === 'string' ? demoPath(value) : value;
}
const photo = (url) => ({ assetId: `demo-photo:${/([^/]+)\.webp$/.exec(url)[1]}` });
const demoPath = (path) =>
  path.replace(/^\/(products|categories|collections)\/(?:.+\/)?([^/]+)$/, '/$1/demo-$2');

function blocksOf(name) {
  const file = new URL(`../../examples/theme-computers/pages/${name}.page.json`, import.meta.url);
  return JSON.parse(readFileSync(file, 'utf8')).blocks.map((block) => ({
    ...block,
    data: forDemo(block.data),
  }));
}
const home = blocksOf('home');
const dataOf = (apiId) => home.find((block) => block.apiId === apiId).data;

/** The blocks of a page that say more with the demo shop behind them, as the sample page has them. */
const FILLED = ['page-top', 'shop-hours', 'product-carousel'];
/** The shop writes its own terms: the demo says nothing in its name there. */
const HAS_TEXTS = ['help'];
function page(seed) {
  const sample = blocksOf(seed.page.slug);
  const filled = HAS_TEXTS.includes(seed.page.slug) ? [...FILLED, 'rich-text'] : FILLED;
  return {
    ...seed,
    blocks: seed.blocks.map((block, at) => {
      if (!filled.includes(block.apiId)) return block;
      const nth = seed.blocks.slice(0, at).filter(({ apiId }) => apiId === block.apiId).length;
      const data = sample.filter(({ apiId }) => apiId === block.apiId)[nth].data;
      // The title of a page is the theme's own, which every language has already.
      return { ...block, data: block.apiId === 'page-top' ? { ...data, heading: '' } : data };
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
          : seed
      ),
      ...starterPages().map(page),
    ],
    templateRoles: {
      header: { ...header, data: dataOf('navigation') },
      footer: { ...footer, data: dataOf('footer') },
    },
    // Every page is the theme's own, and stays when the demo data is taken away.
    contentPages: [],
  };
}
