// What the demo data puts on a new shop's pages, in English: the theme's sample pages
// (`examples/theme-hardware/pages/`) as they are, leading to the demo's own catalogue and with its
// photos. `scripts/build-demo-seeds.mjs` writes `demo/seeds.json` from this and from the Icelandic in
// `demo/strings/is-IS.json`.
import { readFileSync } from 'node:fs';
import {
  starterPages,
  starterTemplateRoles,
  starterTemplates,
} from '../../examples/theme-hardware/app/templates.ts';

const DELIVERY = [
  'We send orders within 1 to 3 working days. You see what delivery costs before you pay.',
  'You can also collect your order from any of our shops, free of charge.',
  'Changed your mind? Bring unused goods back within 30 days and we refund you in full.',
];
const CONTACT = [
  'Ask about a product, an order or which tool does the job. We answer within one working day.',
];
const doc = (paragraphs) => ({
  type: 'doc',
  content: paragraphs.map((text) => ({ type: 'paragraph', content: [{ type: 'text', text }] })),
});
const BODIES = { delivery: doc(DELIVERY), contact: doc(CONTACT) };

/** A sample page names a product or a department by the path the theme's own demo shop has it under. */
function forDemo(value, key) {
  if (Array.isArray(value)) return value.map((item) => forDemo(item));
  if (typeof value === 'object' && value !== null) {
    if (value.assetId !== undefined) return photo(value.url);
    if (value._type === 'collection') return { ...value, slug: `demo-${value.slug}` };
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
  const file = new URL(`../../examples/theme-hardware/pages/${name}.page.json`, import.meta.url);
  return JSON.parse(readFileSync(file, 'utf8')).blocks.map((block) => ({
    ...block,
    data: forDemo(block.data),
  }));
}
const home = blocksOf('home');
const dataOf = (apiId) => home.find((block) => block.apiId === apiId).data;

/** The blocks of a page that say more with the demo shop behind them. */
function page(seed) {
  const sample = blocksOf(seed.page.slug);
  return {
    ...seed,
    blocks: seed.blocks.map((block) => {
      if (['shops', 'search'].includes(block.apiId)) {
        return { ...block, data: sample.find(({ apiId }) => apiId === block.apiId).data };
      }
      const body = block.apiId === 'page-text' ? BODIES[seed.page.slug] : undefined;
      return body === undefined ? block : { ...block, data: { ...block.data, body } };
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
