// @vitest-environment jsdom
import { mount } from '@vue/test-utils';
import { h, nextTick } from 'vue';
import { flushPromises } from '@vue/test-utils';
import { axe } from '../../../test/support/axe';
import { describe, expect, it } from 'vitest';
import Block from '../Block.vue';
import mock from '../mock.json';
import preview from '../preview.json';
import { mountOptions } from '../../../test/support/mountBlock';

// `mock.json` is the seed Studio writes on insert (no image/slides — Core's write-side media
// validator rejects a fixture-shaped object there); `preview.json` is the demo-imagery overlay
// `scripts/generate-stories.mjs`'s `Default` story merges onto it.
const withImage = { ...mock, ...preview };

const VARIANTS = [
  'image-right',
  'image-left',
  'image-background',
  'centered',
  'split-carousel',
  'card',
] as const;

describe('hero block', () => {
  it('renders the mock content', async () => {
    const wrapper = mount(Block, mountOptions({ entry: { id: 'e1', data: mock } }));
    expect(wrapper.text()).toContain(mock.heading);
    expect(await axe(wrapper.element)).toHaveNoViolations();
  });

  /**
   * Every `@tablet:`/`@content:` class in this block measures against the nearest `@container`
   * ancestor — `Container` (the block's other wrapper) declares none of its own, so the block's
   * `@content:grid-cols-2`/`@tablet:flex-row`/etc. only ever take effect because `Section`'s own
   * root already carries `@container` (see `Section.vue`). Asserted directly so a future change
   * that swaps the root away from `Section` (or a root `class` that drops it)
   * fails loudly instead of silently keeping every block at its mobile layout at every width.
   */
  it('the block root carries @container, so its @tablet:/@content: classes have something to measure against', () => {
    const wrapper = mount(Block, mountOptions({ entry: { id: 'e1', data: mock } }));
    expect(wrapper.get('section').classes()).toContain('eldra:@container');
  });

  it.each(VARIANTS)(
    'renders the bare mock.json axe-clean for the %s variant, with no <img> and exactly one h1 (regression net for a freshly-inserted block)',
    async (variant) => {
      const wrapper = mount(
        Block,
        mountOptions({ entry: { id: 'e1', data: { ...mock, variant } } })
      );
      expect(wrapper.find('img').exists()).toBe(false);
      expect(wrapper.findAll('h1')).toHaveLength(1);
      expect(await axe(wrapper.element)).toHaveNoViolations();
    }
  );

  it.each(VARIANTS)(
    "loads the %s variant's first image eagerly at high priority and any later slide lazily (the hero is the LCP element)",
    async (variant) => {
      const wrapper = mount(
        Block,
        mountOptions({ entry: { id: 'e1', data: { ...withImage, variant } } })
      );
      await flushPromises();
      const images = wrapper.findAll('img[data-part="media"]');
      expect(images.length).toBeGreaterThan(0);
      expect(images[0]!.attributes('loading')).toBe('eager');
      expect(images[0]!.attributes('fetchpriority')).toBe('high');
      for (const later of images.slice(1)) {
        expect(later.attributes('loading')).toBe('lazy');
        expect(later.attributes('fetchpriority')).toBeUndefined();
      }
    }
  );

  it('image-background falls back to a plain surface (not primary-contrast-on-nothing) when there is no image yet', () => {
    const wrapper = mount(
      Block,
      mountOptions({ entry: { id: 'e1', data: { ...mock, variant: 'image-background' } } })
    );
    const section = wrapper.get('section');
    expect(section.classes()).toContain('eldra:bg-surface-strong');
    expect(section.classes()).not.toContain('eldra:text-primary-contrast');
  });

  it.each(VARIANTS)(
    'renders the heading exactly once for the %s variant, with the preview image/slides',
    async (variant) => {
      const wrapper = mount(
        Block,
        mountOptions({ entry: { id: 'e1', data: { ...withImage, variant } } })
      );
      expect(wrapper.findAll('h1')).toHaveLength(1);
      expect(wrapper.get('h1').text()).toBe(withImage.heading);
      expect(await axe(wrapper.element)).toHaveNoViolations();
    }
  );

  describe('card variant', () => {
    const card = { ...withImage, variant: 'card' };

    it('renders the heading before the photo in the DOM, and the photo as a 21:9 frame from 1101px', () => {
      const wrapper = mount(Block, mountOptions({ entry: { id: 'e1', data: card } }));
      const html = wrapper.html();
      expect(html.indexOf('<h1')).toBeLessThan(html.indexOf('<img'));
      const frame = wrapper.get('[data-part="frame"]');
      expect(frame.classes()).toContain('@min-[68.8125rem]:aspect-[21/9]!');
    });

    /**
     * WS-1277: the caption was three typed fields, its price a string ("ISK 4,790") that ignored the
     * regional format and the shopper's currency and went stale with the catalog. It is the picked
     * product now, its name, price and link all read from the storefront.
     */
    it('names the picked product and its price from the catalog, and links to it', async () => {
      const wrapper = mount(Block, mountOptions({ entry: { id: 'e1', data: card } }));
      await flushPromises();
      const caption = wrapper.get('[data-eldra-hero-caption]');
      expect(caption.text()).toContain('Glazed milk jug');
      expect(caption.attributes('href')).toBe('/products/glazed-milk-jug');
      expect(caption.text()).toContain('$34');
    });

    it('writes the price in the regional format and the store currency', async () => {
      const wrapper = mount(
        Block,
        mountOptions(
          { entry: { id: 'e1', data: card } },
          {
            locale: 'en-US',
            commerce: { currency: 'ISK', taxInclusivePricing: true, defaultTaxRate: 0.24 },
            region: { countryCode: 'IS', formatLocale: 'is-IS', timeZone: 'Atlantic/Reykjavik' },
          }
        )
      );
      await flushPromises();
      const caption = wrapper.get('[data-eldra-hero-caption]');
      // `is-IS` writes a no-break space before the currency.
      expect(caption.text()).toMatch(/34\u00a0kr\./);
      expect(caption.text()).not.toContain('ISK');
    });

    it('takes its own text in place of the product name, keeping the price and link', async () => {
      const wrapper = mount(
        Block,
        mountOptions({
          entry: { id: 'e1', data: { ...card, captionLabel: 'Our bestselling jug' } },
        })
      );
      await flushPromises();
      const caption = wrapper.get('[data-eldra-hero-caption]');
      expect(caption.text()).toContain('Our bestselling jug');
      expect(caption.text()).not.toContain('Glazed milk jug');
      expect(caption.attributes('href')).toBe('/products/glazed-milk-jug');
    });

    it('draws the caption as a pill whose words are never underlined, at rest, hovered or pressed', async () => {
      // The design's shoppable pill (`.nw-shoppable`): the pill is the affordance. `Link`'s
      // `underline: false` still underlines on hover and press, so the caption turns both off.
      const wrapper = mount(Block, mountOptions({ entry: { id: 'e1', data: card } }));
      await flushPromises();
      const caption = wrapper.get('[data-eldra-hero-caption]');
      for (const token of [
        'no-underline',
        'hover:no-underline',
        'active:no-underline',
        'rounded-full',
      ]) {
        expect(caption.classes()).toContain(token);
      }
      expect(caption.classes()).toContain('eldra:hover:underline');
    });

    it('shows no caption without a product, for a sold-out one, or outside the card variant', async () => {
      const caption = async (data: Record<string, unknown>) => {
        const wrapper = mount(Block, mountOptions({ entry: { id: 'e1', data } }));
        await flushPromises();
        return wrapper.find('[data-eldra-hero-caption]').exists();
      };
      expect(await caption({ ...card, captionProduct: null })).toBe(false);
      expect(
        await caption({
          ...card,
          captionProduct: { _type: 'product', slug: 'enamel-camp-cups-set-of-6' },
        })
      ).toBe(false);
      // A draft's bare stub names no slug yet: nothing to look up until it is published.
      expect(await caption({ ...card, captionProduct: { _type: 'product', id: 'abc' } })).toBe(
        false
      );
      expect(await caption({ ...card, variant: 'image-right' })).toBe(false);
    });
  });

  it('carries the framing marker attributes on the rendered image (image-right)', () => {
    const wrapper = mount(
      Block,
      mountOptions({ entry: { id: 'hero-1', data: { ...withImage, variant: 'image-right' } } })
    );
    const img = wrapper.get('img');
    expect(img.attributes('data-eldra-framing')).toBe('image');
    expect(img.attributes('data-eldra-framing-entry')).toBe('hero-1');
  });

  it('carries the framing marker attributes on the background image (image-background)', () => {
    const wrapper = mount(
      Block,
      mountOptions({
        entry: { id: 'hero-1', data: { ...withImage, variant: 'image-background' } },
      })
    );
    const img = wrapper.get('img');
    expect(img.attributes('data-eldra-framing')).toBe('image');
    expect(img.attributes('data-eldra-framing-entry')).toBe('hero-1');
  });

  it('applies the xl radius to the frame for the image-right variant', () => {
    const wrapper = mount(
      Block,
      mountOptions({ entry: { id: 'e1', data: { ...withImage, variant: 'image-right' } } })
    );
    expect(wrapper.get('[data-part="frame"]').classes()).toContain('eldra:rounded-xl');
  });

  /**
   * The background image must cover the section it sits behind, which needs `Image`'s root to
   * fill the section (`absolute inset-0 h-full w-full`) and its frame to fill the root (`h-full
   * w-full`) rather than reserving its own aspect-ratio box. jsdom does not compute layout, so
   * this asserts the classes/style that make that geometry hold, not the rendered pixels.
   */
  it('fills the section for the image-background variant (root/frame classes, no forced aspect-ratio)', () => {
    const wrapper = mount(
      Block,
      mountOptions({
        entry: { id: 'e1', data: { ...withImage, variant: 'image-background' } },
      })
    );
    // `Section` and `Container` also carry `data-part="root"` on their own elements — this
    // scopes to the one Image's `fill` prop actually put the absolute-fill classes on.
    const root = wrapper.get('[data-part="root"].absolute');
    expect(root.classes()).toEqual(
      expect.arrayContaining(['absolute', 'inset-0', 'h-full', 'w-full'])
    );
    const frame = wrapper.get('[data-part="frame"]');
    expect(frame.classes()).toEqual(expect.arrayContaining(['h-full', 'w-full']));
    expect(frame.attributes('style')).toContain('aspect-ratio: auto');
    const media = wrapper.get('[data-part="media"]');
    expect(media.classes()).toEqual(
      expect.arrayContaining(['eldra:object-cover', 'eldra:h-full', 'eldra:w-full'])
    );
  });

  it('renders no built-in CTAs — the seeded state carries no destination for either', () => {
    const wrapper = mount(Block, mountOptions({ entry: { id: 'e1', data: mock } }));
    expect(wrapper.text()).not.toContain(mock.primaryCtaLabel);
    expect(wrapper.text()).not.toContain(mock.secondaryCtaLabel);
    expect(wrapper.findAll('a')).toHaveLength(0);
  });

  it('falls back to the built-in CTAs when the actions slot is empty and hrefs are set', () => {
    const primaryCtaHref = '/collections/new';
    const secondaryCtaHref = '/pages/about';
    const wrapper = mount(
      Block,
      mountOptions({ entry: { id: 'e1', data: { ...mock, primaryCtaHref, secondaryCtaHref } } })
    );
    expect(wrapper.text()).toContain(mock.primaryCtaLabel);
    expect(wrapper.text()).toContain(mock.secondaryCtaLabel);
  });

  it('routes both same-site CTAs through the router, not a document navigation', () => {
    const primaryCtaHref = '/collections/new';
    const secondaryCtaHref = '/pages/about';
    const wrapper = mount(
      Block,
      mountOptions({ entry: { id: 'e1', data: { ...mock, primaryCtaHref, secondaryCtaHref } } })
    );
    // Both destinations are same-site, so both must go through `EldraRouterLink` -> `NuxtLink`.
    // `Button` reaches it through the same `as` prop `Link` uses, and hands it the destination as
    // `to`: asserting the component's prop (not the rendered `href`) is what tells the two apart,
    // since the stub renders an `<a href>` either way.
    const destinations = wrapper
      .findAllComponents({ name: 'NuxtLink' })
      .map((link) => link.props('to'));
    expect(destinations).toEqual([primaryCtaHref, secondaryCtaHref]);
  });

  it('leaves an off-site CTA a plain document navigation', () => {
    const secondaryCtaHref = '/pages/about';
    const wrapper = mount(
      Block,
      mountOptions({
        entry: {
          id: 'e1',
          data: { ...mock, primaryCtaHref: 'https://example.com/shop', secondaryCtaHref },
        },
      })
    );
    expect(wrapper.findAllComponents({ name: 'NuxtLink' }).map((l) => l.props('to'))).toEqual([
      secondaryCtaHref,
    ]);
    expect(wrapper.get('a[href="https://example.com/shop"]').text()).toBe(mock.primaryCtaLabel);
  });

  it('renders a placed actions slot instead of the built-in CTAs', () => {
    const wrapper = mount(Block, {
      ...mountOptions({ entry: { id: 'e1', data: mock } }),
      slots: { actions: () => h('button', 'Custom action') },
    });
    expect(wrapper.text()).toContain('Custom action');
    expect(wrapper.text()).not.toContain(mock.primaryCtaLabel);
  });

  describe('split-carousel', () => {
    it('renders one figure per slide, each a "slide" of the total, with a 4/5 framed image', () => {
      const wrapper = mount(
        Block,
        mountOptions({ entry: { id: 'e1', data: { ...withImage, variant: 'split-carousel' } } })
      );
      const figures = wrapper.findAll('figure');
      expect(figures).toHaveLength(withImage.slides.length);
      figures.forEach((figure, index) => {
        expect(figure.attributes('aria-roledescription')).toBe('slide');
        expect(figure.attributes('aria-label')).toBe(`${index + 1} of ${withImage.slides.length}`);
      });
      expect(wrapper.findAll('[data-part="frame"]')[0]?.classes()).toContain('eldra:rounded-xl');
    });

    it('wraps a slide with a same-site link in the router, and leaves an unlinked slide plain', () => {
      const wrapper = mount(
        Block,
        mountOptions({ entry: { id: 'e1', data: { ...withImage, variant: 'split-carousel' } } })
      );
      // Scoped to the track: the copy column's own primary/secondary CTAs also route through
      // `NuxtLink` and would otherwise be picked up by a bare `findAllComponents`.
      const links = wrapper.get('[data-part="track"]').findAllComponents({ name: 'NuxtLink' });
      expect(links.map((link) => link.props('to'))).toEqual(withImage.slides.map((s) => s.href));
    });

    it('renders a slide with no link as a plain figure (no anchor at all)', () => {
      const slides = [
        { image: preview.slides[0]!.image, alt: 'Terracotta serving bowl' },
        { ...preview.slides[1]!, href: 'https://example.com/off-site' },
      ];
      const wrapper = mount(
        Block,
        mountOptions({
          entry: { id: 'e1', data: { ...mock, variant: 'split-carousel', slides } },
        })
      );
      const figures = wrapper.findAll('figure');
      expect(figures[0]?.find('a').exists()).toBe(false);
      expect(figures[1]?.get('a').attributes('href')).toBe('https://example.com/off-site');
      expect(
        wrapper.get('[data-part="track"]').findAllComponents({ name: 'NuxtLink' })
      ).toHaveLength(0);
    });

    /**
     * The slides are linked figures, so the carousel takes one tab stop on the active slide and
     * the track itself is not focusable (`@eldrajs/ui`'s `Carousel`; the whole rule, and the
     * unlinked-figure half of it, is in `test/carouselKeyboard.spec.ts`). The arrow keys are
     * dispatched from a slide rather than from the track for the same reason — that is where the
     * key event really starts now, and it bubbles to the track's own handler from there.
     */
    it('ArrowLeft/ArrowRight move one slide from inside one, and disable the arrows at the ends', async () => {
      const wrapper = mount(
        Block,
        mountOptions({ entry: { id: 'e1', data: { ...withImage, variant: 'split-carousel' } } })
      );
      // `useCarousel`'s `annotate()`/`updateEdges()` run in `onMounted` and mutate reactive state
      // there — the DOM only reflects it after the next tick.
      await nextTick();
      const track = wrapper.get('[data-part="track"]');
      expect(track.attributes('tabindex')).toBeUndefined();
      const slides = () => Array.from(track.element.children) as HTMLElement[];
      const prevButton = () => wrapper.get('[data-part="prev"]');
      const nextButton = () => wrapper.get('[data-part="next"]');
      const pressOn = async (index: number, key: string) => {
        slides()[index]!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
        await nextTick();
      };

      // One entry point: the active slide's own link. A slide that holds a control carries no
      // `tabindex` of its own — there is nothing for one to do there — and every other slide's
      // link is parked out of the tab sequence.
      expect(slides()[0]?.getAttribute('tabindex')).toBeNull();
      expect(slides()[0]?.querySelector('a[href]')?.getAttribute('tabindex')).toBeNull();
      expect(slides()[1]?.querySelector('a[href]')?.getAttribute('tabindex')).toBe('-1');

      expect(prevButton().attributes('disabled')).toBeDefined();
      expect(nextButton().attributes('disabled')).toBeUndefined();

      await pressOn(0, 'ArrowRight');
      await pressOn(1, 'ArrowRight');
      await pressOn(2, 'ArrowRight');
      expect(prevButton().attributes('disabled')).toBeUndefined();
      expect(nextButton().attributes('disabled')).toBeDefined();

      await pressOn(3, 'ArrowLeft');
      expect(nextButton().attributes('disabled')).toBeUndefined();
    });

    it('never leaves focus on a disabled arrow', async () => {
      const wrapper = mount(Block, {
        ...mountOptions({
          entry: { id: 'e1', data: { ...withImage, variant: 'split-carousel' } },
        }),
        attachTo: document.body,
      });
      await nextTick();
      const nextButton = wrapper.get('[data-part="next"]');
      (nextButton.element as HTMLButtonElement).focus();
      expect(document.activeElement).toBe(nextButton.element);
      // 4 slides: three "next" clicks land on the last one, disabling `next`.
      await nextButton.trigger('click');
      await nextButton.trigger('click');
      await nextButton.trigger('click');
      expect(document.activeElement).toBe(wrapper.get('[data-part="prev"]').element);
      wrapper.unmount();
    });

    it('never autoplays', () => {
      const wrapper = mount(
        Block,
        mountOptions({ entry: { id: 'e1', data: { ...withImage, variant: 'split-carousel' } } })
      );
      expect(wrapper.find('[data-part="pause"]').exists()).toBe(false);
    });

    it('renders no carousel and no <img> with no slides yet (bare mock), and passes axe', async () => {
      const wrapper = mount(
        Block,
        mountOptions({ entry: { id: 'e1', data: { ...mock, variant: 'split-carousel' } } })
      );
      expect(wrapper.find('[data-part="track"]').exists()).toBe(false);
      expect(wrapper.find('img').exists()).toBe(false);
      expect(await axe(wrapper.element)).toHaveNoViolations();
    });
  });
});
