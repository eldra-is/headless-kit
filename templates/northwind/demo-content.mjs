// What the demo data puts on a new shop's pages, in English. The theme's own seeds
// (`examples/starter-nuxt/app/templates.ts`) stay as they are except where a block here takes the
// place of theirs. `scripts/build-demo-seeds.mjs` writes `demo/seeds.json` from this and from the
// Icelandic in `demo/strings/is-IS.json`.
//
// The copy names no price and no delivery threshold: a new shop has no delivery methods yet, and a
// sentence whose price is unknown is left out of the page.
import {
  starterPages,
  starterTemplateRoles,
  starterTemplates,
} from '../../examples/starter-nuxt/app/templates.ts';

/** A photo of `demo/catalog.json`, by its key. */
const photo = (key) => ({ assetId: `demo-photo:${key}` });
const text = (value) => ({ type: 'text', text: value });
const paragraph = (value) => ({ type: 'paragraph', content: [text(value)] });
const heading = (value) => ({ type: 'heading', attrs: { level: 2 }, content: [text(value)] });
const list = (...items) => ({
  type: 'bulletList',
  content: items.map((item) => ({ type: 'listItem', content: [paragraph(item)] })),
});
const doc = (...content) => ({ type: 'doc', content });
const link = (label, url, children) => ({
  kind: 'url',
  url,
  label,
  ...(children && { children }),
});

const PHONE = { label: '555 0142', href: 'tel:5550142' };
const EMAIL = 'hello@northwind.example';
const ADDRESS = '14 Harbour Street, Northwind Bay';

const CERAMICS = '/categories/demo-ceramics';
const KNITWEAR = '/categories/demo-knitwear';
const KITCHEN = '/categories/demo-kitchen';
const ARTICLE = '/slower-morning-coffee';

const header = {
  links: [
    link('Shop', '/products', [
      link('All products', '/products'),
      link('The winter edit', '/collections/demo-winter-edit'),
      link('Best sellers', '/collections/demo-best-sellers'),
      link('Gifts', '/collections/demo-gifts'),
    ]),
    link('Ceramics', CERAMICS),
    link('Knitwear', KNITWEAR),
    link('Kitchen', KITCHEN),
    link('About us', '/about'),
  ],
  infoItems: [
    { text: 'Delivered in 1 to 3 days', icon: 'truck', placement: 'start' },
    { text: '30 days to return', icon: 'arrow-back-up', placement: 'start' },
    { text: 'Help', href: '/help', placement: 'end' },
    { text: 'Contact us', href: '/contact', placement: 'end' },
  ],
};

const footer = {
  description: '',
  address: ADDRESS,
  phone: PHONE.label,
  email: EMAIL,
  hours: 'Open Mon to Fri 10:00 - 18:00, Sat 10:00 - 16:00',
  groups: [
    {
      kind: 'none',
      label: 'Shop',
      children: [
        link('All products', '/products'),
        link('Ceramics', CERAMICS),
        link('Knitwear', KNITWEAR),
        link('Kitchen', KITCHEN),
      ],
    },
    {
      kind: 'none',
      label: 'Help',
      children: [
        link('Questions and answers', '/help'),
        link('Delivery and returns', '/delivery-and-returns'),
        link('Contact us', '/contact'),
      ],
    },
    {
      kind: 'none',
      label: 'About us',
      children: [link('Our story', '/about'), link('Five small coffee rituals', ARTICLE)],
    },
  ],
};

const newsletter = {
  variant: 'split',
  heading: 'Letters from the shop',
  text: 'New pieces and restocks, once a month.',
  consent: doc(paragraph('Unsubscribe at any time.')),
  requireConsentCheckbox: false,
  helpHeading: 'Questions before you buy?',
  helpText: 'Sizes, glazes, gift ideas: we know every piece in the shop.',
  contacts: [
    { icon: 'phone', ...PHONE },
    { icon: 'mail', label: EMAIL, href: `mailto:${EMAIL}` },
    { icon: 'map-pin', label: ADDRESS },
  ],
  sectionBackground: 'none',
};

const home = [
  {
    id: 'home-hero',
    apiId: 'hero',
    data: {
      variant: 'card',
      eyebrow: 'New this season',
      heading: 'Made slowly, used daily',
      subheading:
        'Stoneware, knitwear and kitchen goods from small workshops, chosen to be used every day and kept for years.',
      primaryCtaLabel: 'Shop new arrivals',
      primaryCtaHref: '/collections/demo-winter-edit',
      secondaryCtaLabel: 'Our story',
      secondaryCtaHref: '/about',
      spacing: 'md',
      image: photo('hero'),
    },
  },
  {
    id: 'home-trust-strip',
    apiId: 'trust-strip',
    data: {
      variant: 'numbered',
      items: [
        {
          icon: 'needle-thread',
          title: 'Made by people we know',
          text: 'Every piece comes from a small workshop.',
        },
        {
          icon: 'truck',
          title: 'Quick delivery',
          text: 'Sent in 1 to 3 days, or collect from the shop.',
        },
        {
          icon: 'arrow-back-up',
          title: '30 days to change your mind',
          text: 'Unused items back for a full refund.',
        },
      ],
      mobileLayout: 'grid',
      showPayments: false,
      background: 'none',
    },
  },
  {
    id: 'home-categories',
    apiId: 'feature-grid',
    data: {
      variant: 'arched',
      heading: 'Shop by category',
      headLinkLabel: 'All products',
      headLinkHref: '/products',
      columns: '3',
      mediaType: 'image',
      items: [
        {
          image: photo('terracotta'),
          title: 'Ceramics',
          text: 'Mugs, plates and pots',
          href: CERAMICS,
        },
        {
          image: photo('yarn'),
          title: 'Knitwear',
          text: 'Sweaters and throws',
          href: KNITWEAR,
        },
        {
          image: photo('kitchen'),
          title: 'Kitchen',
          text: 'Bowls, cups and plates',
          href: KITCHEN,
        },
      ],
    },
  },
  {
    id: 'home-product-carousel',
    apiId: 'product-carousel',
    data: {
      eyebrow: 'Just in',
      heading: 'New arrivals',
      variant: 'collection',
      sourceCollection: { _type: 'collection', slug: 'demo-winter-edit' },
      layout: 'grid',
      limit: '8',
      quickAdd: true,
      filters: [
        { label: 'Ceramics', category: 'demo-ceramics' },
        { label: 'Knitwear', category: 'demo-knitwear' },
        { label: 'Kitchen', category: 'demo-kitchen' },
      ],
      showSwatches: true,
      background: 'none',
    },
  },
  {
    id: 'home-split-content',
    apiId: 'split-content',
    data: {
      startWith: 'image-left',
      background: 'surface',
      rows: [
        {
          image: photo('wheel'),
          eyebrow: 'The makers',
          heading: 'We know who made it',
          text: doc(
            paragraph(
              'We visit every workshop we buy from, and we keep the pieces that are a pleasure to use.'
            )
          ),
          linkLabel: 'Read our story',
          href: '/about',
        },
        {
          image: photo('coffee-table'),
          eyebrow: 'From the journal',
          heading: 'Five small rituals for a slower morning coffee',
          text: doc(paragraph('Small habits that make the first ten minutes of the day your own.')),
          linkLabel: 'Read the article',
          href: ARTICLE,
        },
      ],
    },
  },
  { id: 'home-newsletter', apiId: 'newsletter', data: newsletter },
];

const productDetail = {
  perks: [
    { icon: 'truck', title: 'Quick delivery', text: 'sent in 1 to 3 days' },
    { icon: 'building-store', title: 'Collect for free', text: `from ${ADDRESS}` },
    { icon: 'arrow-back-up', title: '30 days to return', text: 'on unused items' },
  ],
  tabs: [
    {
      label: 'Care',
      body: doc(
        list(
          'Stoneware: goes in the dishwasher and the microwave',
          'Wool: wash cool or by hand, and dry flat',
          'Wood: wipe with a damp cloth and rub with oil now and then'
        )
      ),
    },
    {
      label: 'Delivery and returns',
      body: doc(
        list(
          'The delivery cost is shown before you pay',
          'Send unused items back within 30 days for a full refund'
        )
      ),
    },
  ],
};

/** The heading of a page whose own blocks have none of the first level. */
const titleBar = (title) => ({
  apiId: 'hero',
  data: { variant: 'centered', heading: title, spacing: 'sm' },
});
const page = (slug, title, ...blocks) => ({
  page: { slug },
  title,
  blocks: [
    { role: 'header' },
    {
      apiId: 'breadcrumbs',
      data: {
        showHome: true,
        homeLabel: 'Home',
        trail: [],
        currentTitle: title,
        showCurrent: true,
        container: 'wide',
      },
    },
    ...blocks,
    { role: 'footer' },
  ],
});
const richText = (title, ...body) => ({
  apiId: 'rich-text',
  data: { heading: title, alignment: 'left', container: 'content', body: doc(...body) },
});
const question = (title, answer, more) => ({
  question: title,
  answer: doc(paragraph(answer)),
  ...more,
});

/** The five pages the menu and the footer lead to. */
const contentPages = [
  page(
    'about',
    'About us',
    titleBar('About us'),
    richText(
      'Made slowly, used daily',
      paragraph(
        'Northwind Goods is a small shop for stoneware, knitwear and kitchen goods. We started with one shelf of mugs, and we still choose every piece ourselves.'
      ),
      paragraph(
        'We buy in small runs, pay the makers up front and sell only what is easy to look after and easy to mend.'
      )
    ),
    {
      apiId: 'split-content',
      data: {
        startWith: 'image-right',
        background: 'surface',
        rows: [
          {
            image: photo('clay-hands'),
            eyebrow: 'Harbour Pottery',
            heading: 'Stoneware, thrown and glazed by hand',
            text: doc(
              paragraph(
                'The clay is mixed in the morning and thrown before noon. Each piece is fired twice, so it stands up to years of daily use.'
              )
            ),
            linkLabel: 'See the ceramics',
            href: CERAMICS,
          },
          {
            image: photo('yarn-tools'),
            eyebrow: 'Fell & Fleece',
            heading: 'Knitwear from their own flock',
            text: doc(
              paragraph(
                'The wool is shorn, spun and knitted within the same valley, in colours that suit most things you already own.'
              )
            ),
            linkLabel: 'See the knitwear',
            href: KNITWEAR,
          },
        ],
      },
    }
  ),
  page('help', 'Help', titleBar('Help'), {
    apiId: 'faq',
    data: {
      variant: 'one-column',
      heading: 'Questions and answers',
      intro: 'Delivery, returns and looking after the things you buy from us.',
      exclusive: true,
      items: [
        question(
          'How long does delivery take?',
          'We send most orders within 1 to 3 working days, and we email you as soon as yours is on its way.',
          { open: true }
        ),
        question(
          'Can I return something?',
          'Yes. You have 30 days to send back anything unused, and we refund it in full.'
        ),
        question(
          'Why does my mug look different from the photo?',
          'Every piece is glazed by hand and fired in small batches, so the colour varies a little from one to the next.'
        ),
        question(
          'How should I wash wool?',
          'Air it more and wash it less. When it needs a wash, use cool water and a wool detergent, press the water out in a towel and dry it flat.'
        ),
        question(
          'Do the ceramics go in the dishwasher?',
          'Yes, all our stoneware goes in the dishwasher and the microwave. Terracotta pots do not.'
        ),
      ],
      contactText: 'Still wondering about something?',
      contactLinkLabel: 'Contact us',
      contactLinkHref: '/contact',
      sectionBackground: 'none',
    },
  }),
  page(
    'delivery-and-returns',
    'Delivery and returns',
    titleBar('Delivery and returns'),
    richText(
      'How it works',
      heading('Delivery'),
      paragraph(
        'We send orders within 1 to 3 working days. You see what delivery costs before you pay, and you can collect your order from the shop for free.'
      ),
      heading('Returns'),
      paragraph('Changed your mind? You have 30 days from the day your order arrives.'),
      list(
        'The item is unused and in its packaging',
        'Send it back to us or bring it to the shop',
        'We refund you when we have received it'
      ),
      heading('Something broken?'),
      paragraph(
        'Send us a photo within a week, and we send you a new one or refund you, whichever you prefer.'
      )
    )
  ),
  page('contact', 'Contact us', titleBar('Contact us'), {
    apiId: 'contact',
    data: {
      variant: 'split',
      heading: 'How to reach us',
      hideHeading: false,
      intro: 'Ask about an order, a size or which glaze to choose. We are happy to help.',
      address: '14 Harbour Street\nNorthwind Bay',
      hours: [
        { days: 'Mon to Fri', time: '10:00 - 18:00' },
        { days: 'Saturday', time: '10:00 - 16:00' },
        { days: 'Sunday', time: 'Closed' },
      ],
      phone: PHONE.label,
      email: EMAIL,
      topics: [
        { label: 'My order' },
        { label: 'Returns' },
        { label: 'A product' },
        { label: 'Something else' },
      ],
      showOrderNumber: true,
      successText: 'We answer within one working day, usually sooner.',
    },
  }),
  page(ARTICLE.slice(1), 'Five small rituals for a slower morning coffee', {
    apiId: 'article',
    data: {
      title: 'Five small rituals for a slower morning coffee',
      dek: 'Small habits that make the first ten minutes of the day your own.',
      categoryLabel: 'At home',
      publishedAt: '2026-11-02T09:00:00Z',
      readingTime: '2 min read',
      coverImage: photo('coffee-table'),
      body: doc(
        paragraph(
          'A good morning does not need an early alarm. It needs ten minutes that nobody else has asked for.'
        ),
        heading('Before you brew'),
        list(
          'Warm the cup with hot water, so the coffee stays warm for longer',
          'Grind the beans by hand and enjoy the smell',
          'Leave the phone in another room'
        ),
        heading('While you drink'),
        list('Sit down, even if it is only for five minutes', 'Use the cup you like best'),
        paragraph('Wash the cup by hand when you are done. Then the day may begin.')
      ),
      showByline: false,
    },
  }),
];

const withData = (block, data) => ({ ...block, data: { ...block.data, ...data } });

function template(seed) {
  if (seed.schemaApiId === 'home') return { ...seed, blocks: home };
  const blocks = seed.blocks
    // The starter's call to action sells a gift card, which the demo does not have.
    .filter(({ apiId }) => apiId !== 'cta')
    .map((block) => {
      if (block.apiId === 'product-detail') {
        const { sizeGuideHref: _noSizeGuide, ...data } = block.data;
        return withData({ ...block, data }, productDetail);
      }
      if (block.apiId === 'product-carousel') {
        const { viewAllLabel: _oneCategory, ...data } = block.data;
        return { ...block, data };
      }
      return block;
    });
  return { ...seed, blocks };
}

/** The demo's seeds as a theme declares them (`eldra.templates`, `eldra.templateRoles`). */
export function demoContent() {
  const roles = starterTemplateRoles();
  return {
    templates: [...starterTemplates().map(template), ...starterPages(), ...contentPages],
    templateRoles: {
      header: withData(roles.header, header),
      footer: withData(roles.footer, footer),
    },
    contentPages: contentPages.map((seed) => seed.page.slug),
  };
}
