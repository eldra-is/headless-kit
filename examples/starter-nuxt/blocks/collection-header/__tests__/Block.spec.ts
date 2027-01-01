// @vitest-environment jsdom
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { createSSRApp, h, ref, type Ref } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { axe } from '../../../test/support/axe';
import Block from '../Block.vue';
import mock from '../mock.json';
import preview from '../preview.json';
import { mountOptions } from '../../../test/support/mountBlock';
import enUS from '../../../i18n/en-US.json';
import { createDemoStorefront, demoCollectionId } from '../../../app/storefront/demo';
import { STOREFRONT_KEY } from '../../../app/storefront/types';
import type {
  StorefrontCollectionInfo,
  StorefrontResult,
  StorefrontSource,
} from '../../../app/storefront/types';

/** Only `variant` is required at the schema level — the "genuinely minimal" fixture every
 *  rebuilt block spec covers alongside the full `mock.json` (see `blocks/faq/__tests__/
 *  Block.spec.ts`'s own `bare` comment). Every other value — title, description, image, count —
 *  falls back to the demo storefront's default collection (`winter-knitwear`, `demo.ts`). */
const bare = { variant: 'image' as const };

/** jsdom reports `scrollHeight`/`clientHeight` as `0`/`0` for every element, so the clamp never
 *  "overflows" on its own — a known jsdom limitation. Stubbing both on
 *  the element prototype (restored after each test) is what lets a test drive the Read more
 *  disclosure's own overflow check deterministically. */
let restoreOverflowStub: (() => void) | null = null;

/** `scrollHeight`/`clientHeight` are inherited from `Element.prototype` in jsdom, not owned by
 *  `HTMLElement.prototype` itself — `getOwnPropertyDescriptor(HTMLElement.prototype, ...)` returns
 *  `undefined`, so the stub has to be *deleted* (not "restored to undefined") to stop shadowing the
 *  inherited accessor once a test is done with it. */
function stubOverflow(scrollHeight: number, clientHeight: number): void {
  const scrollDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollHeight');
  const clientDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientHeight');
  Object.defineProperty(HTMLElement.prototype, 'scrollHeight', {
    configurable: true,
    value: scrollHeight,
  });
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
    configurable: true,
    value: clientHeight,
  });
  restoreOverflowStub = () => {
    if (scrollDescriptor)
      Object.defineProperty(HTMLElement.prototype, 'scrollHeight', scrollDescriptor);
    else delete (HTMLElement.prototype as Record<string, unknown>).scrollHeight;
    if (clientDescriptor)
      Object.defineProperty(HTMLElement.prototype, 'clientHeight', clientDescriptor);
    else delete (HTMLElement.prototype as Record<string, unknown>).clientHeight;
  };
}

const trackedWrappers: VueWrapper[] = [];
afterEach(() => {
  for (const wrapper of trackedWrappers.splice(0)) wrapper.unmount();
  restoreOverflowStub?.();
  restoreOverflowStub = null;
});

/**
 * Mounts the block and lets the demo storefront's own `catalog.collection(handle)` resolve —
 * `createDemoResult` (`app/storefront/demo.ts`) always settles one tick after `watch(..., {
 * immediate: true })` fires, the same "real (if brief) pending transition" every storefront
 * consumer sees, so every assertion that reads the store's title/description/image/count needs a
 * `flushPromises()` first.
 */
async function mountHeader(data: Record<string, unknown>, source?: StorefrontSource) {
  const base = mountOptions({ entry: { id: 'e1', data } });
  const wrapper = mount(Block, {
    ...base,
    global: {
      ...base.global,
      provide: {
        ...base.global.provide,
        ...(source ? { [STOREFRONT_KEY]: source } : {}),
      },
    },
    attachTo: document.body,
  });
  trackedWrappers.push(wrapper);
  await flushPromises();
  return wrapper;
}

describe('collection-header block', () => {
  describe('accessibility', () => {
    it('renders the full mock.json content with no axe violations', async () => {
      const wrapper = await mountHeader(mock);
      expect(wrapper.text()).toContain(mock.title);
      expect(wrapper.text()).toContain('48');
      expect(await axe(wrapper.element)).toHaveNoViolations();
    });

    it('renders the merged mock + preview content (the field-provided image) with no axe violations', async () => {
      const wrapper = await mountHeader({ ...mock, ...preview });
      const img = wrapper.get('img');
      expect(img.attributes('alt')).toBe(preview.image.altText);
      expect(img.attributes('src')).toContain(preview.image.url);
      expect(await axe(wrapper.element)).toHaveNoViolations();
    });

    it('renders the bare, required-fields-only content (every fallback from the store) with no axe violations', async () => {
      const wrapper = await mountHeader(bare);
      expect(wrapper.text()).toContain('Winter knitwear');
      expect(wrapper.text()).toContain('48');
      expect(await axe(wrapper.element)).toHaveNoViolations();
    });

    it.each(['image', 'text-only'] as const)(
      'renders the %s variant with no axe violations',
      async (variant) => {
        const wrapper = await mountHeader({ ...mock, variant });
        expect(await axe(wrapper.element)).toHaveNoViolations();
      }
    );

    it('has no axe violations once Read more is expanded', async () => {
      stubOverflow(200, 60);
      const wrapper = await mountHeader(mock);
      await wrapper.get('button[aria-expanded]').trigger('click');
      expect(wrapper.get('button[aria-expanded]').attributes('aria-expanded')).toBe('true');
      expect(await axe(wrapper.element)).toHaveNoViolations();
    });
  });

  it('renders exactly one h1, which labels the header landmark', async () => {
    const wrapper = await mountHeader(mock);
    const headings = wrapper.findAll('h1');
    expect(headings).toHaveLength(1);
    const header = wrapper.get('header');
    expect(header.attributes('aria-labelledby')).toBe(headings[0]!.attributes('id'));
    expect(headings[0]!.text()).toBe(mock.title);
  });

  describe('breadcrumb', () => {
    it('is a labelled nav with aria-current="page" on the last (current) item', async () => {
      const wrapper = await mountHeader(mock);
      const nav = wrapper.get('nav');
      expect(nav.attributes('aria-label')).toBeTruthy();
      const current = nav.get('[aria-current="page"]');
      expect(current.text()).toBe(mock.title);
    });

    it('is absent when showBreadcrumb is off', async () => {
      const wrapper = await mountHeader({ ...mock, showBreadcrumb: false });
      expect(wrapper.find('nav').exists()).toBe(false);
    });
  });

  describe('read more', () => {
    it('is absent when the description is short (does not overflow the clamp)', async () => {
      const wrapper = await mountHeader(mock);
      expect(wrapper.find('button[aria-expanded]').exists()).toBe(false);
    });

    it('exposes aria-expanded/aria-controls pointing at the description, and toggles the label', async () => {
      stubOverflow(200, 60);
      const wrapper = await mountHeader(mock);
      const button = wrapper.get('button[aria-expanded]');
      const controlsId = button.attributes('aria-controls');
      expect(controlsId).toBeTruthy();
      expect(wrapper.find(`#${controlsId}`).exists()).toBe(true);
      expect(button.attributes('aria-expanded')).toBe('false');
      expect(button.text()).toContain(enUS.collection.readMore);

      await button.trigger('click');
      expect(button.attributes('aria-expanded')).toBe('true');
      expect(button.text()).toContain(enUS.collection.readLess);
    });

    it('toggles with both Enter and Space', async () => {
      stubOverflow(200, 60);
      const wrapper = await mountHeader(mock);
      const button = wrapper.get('button[aria-expanded]');

      await button.trigger('keydown', { key: 'Enter' });
      expect(button.attributes('aria-expanded')).toBe('true');

      await button.trigger('keydown', { key: ' ' });
      expect(button.attributes('aria-expanded')).toBe('false');
    });

    it('Esc on the button collapses it and keeps focus on the button', async () => {
      stubOverflow(200, 60);
      const wrapper = await mountHeader(mock);
      const button = wrapper.get('button[aria-expanded]');

      await button.trigger('click');
      expect(button.attributes('aria-expanded')).toBe('true');
      button.element.focus();

      await button.trigger('keydown', { key: 'Escape' });
      expect(button.attributes('aria-expanded')).toBe('false');
      expect(document.activeElement).toBe(button.element);
    });

    it('Esc from inside the expanded text also collapses it and moves focus to the button', async () => {
      stubOverflow(200, 60);
      const wrapper = await mountHeader(mock);
      const button = wrapper.get('button[aria-expanded]');
      await button.trigger('click');
      expect(button.attributes('aria-expanded')).toBe('true');

      const controlsId = button.attributes('aria-controls');
      const description = wrapper.get(`#${controlsId}`);
      await description.trigger('keydown', { key: 'Escape' });

      expect(button.attributes('aria-expanded')).toBe('false');
      expect(document.activeElement).toBe(button.element);
    });
  });

  describe('layout shift (WS-1451)', () => {
    /** The server-rendered markup of the header, as a detached DOM. jsdom has no layout, so the
     *  box is compared by what decides it: the reserved row's element, its tag, and every class
     *  except `invisible` (visibility never changes a box). */
    async function serverMarkup(data: Record<string, unknown>): Promise<HTMLElement> {
      const base = mountOptions({ entry: { id: 'e1', data } });
      const app = createSSRApp({ render: () => h(Block, base.props) });
      for (const plugin of base.global.plugins) app.use(plugin as never);
      for (const key of Object.getOwnPropertySymbols(base.global.provide)) {
        app.provide(key, base.global.provide[key as unknown as symbol]);
      }
      for (const [name, component] of Object.entries(base.global.components)) {
        app.component(name, component as never);
      }
      const host = document.createElement('div');
      host.innerHTML = await renderToString(app);
      return host;
    }

    function readMoreBox(root: Element) {
      const button = root.querySelector('button[id^="collection-header-readmore-"]')!;
      return {
        tag: button.tagName,
        classes: button
          .getAttribute('class')!
          .split(/\s+/)
          .filter((c) => c !== 'invisible')
          .sort(),
        text: button.textContent!.trim(),
        // Every sibling the button has in its row, so a collapse or an insert would show here.
        siblings: button.parentElement!.children.length,
        descriptionClass: root.querySelector('[id^="collection-header-description-"]')!.className,
      };
    }

    it.each([
      ['a long description (overflows)', true],
      ['a short description (does not overflow)', false],
    ])('keeps the same layout box from server render to mounted with %s', async (_label, long) => {
      if (long) stubOverflow(200, 60);
      const server = await serverMarkup(mock);
      const before = readMoreBox(server);
      const serverButton = server.querySelector('button[id^="collection-header-readmore-"]')!;
      // Reserved on the server, whether or not it will ever show.
      expect(serverButton.classList.contains('invisible')).toBe(true);

      const wrapper = await mountHeader(mock);
      const after = readMoreBox(wrapper.element);
      expect(after).toEqual(before);

      const button = wrapper.get('button[id^="collection-header-readmore-"]');
      expect(button.classes('invisible')).toBe(!long);
    });

    it('hides the reserved button from keyboard and assistive tech until the text overflows', async () => {
      const wrapper = await mountHeader(mock);
      const button = wrapper.get('button[id^="collection-header-readmore-"]');
      expect(button.attributes('aria-hidden')).toBe('true');
      expect(button.attributes('tabindex')).toBe('-1');
      expect(button.attributes('inert')).toBeDefined();
      expect(button.attributes('aria-expanded')).toBeUndefined();
      expect(button.attributes('aria-controls')).toBeUndefined();
    });

    it('shows the button as a normal, named, focusable button once the text overflows', async () => {
      stubOverflow(200, 60);
      const wrapper = await mountHeader(mock);
      const button = wrapper.get('button[id^="collection-header-readmore-"]');
      expect(button.attributes('aria-hidden')).toBeUndefined();
      expect(button.attributes('tabindex')).toBeUndefined();
      expect(button.attributes('inert')).toBeUndefined();
      expect(button.text()).toContain(enUS.collection.readMore);
    });
  });

  describe('count', () => {
    it("always comes from the storefront (the demo collection's 48), never a field", async () => {
      const wrapper = await mountHeader(mock);
      expect(wrapper.text()).toContain(enUS.collection.countMany.replace('{count}', '48'));
    });

    it('is hidden when showCount is off, even though the store still has a count', async () => {
      const wrapper = await mountHeader({ ...mock, showCount: false });
      expect(wrapper.text()).not.toContain('48');
    });
  });

  describe('sub-collection pills', () => {
    it('renders each as a link, marking the current one with aria-current and the filled pill', async () => {
      const wrapper = await mountHeader(mock);
      const list = wrapper.get(`ul[aria-label="${enUS.collection.subcollections}"]`);
      const links = list.findAll('a');
      expect(links).toHaveLength(mock.subcollections.length);

      const current = links.find((link) => link.attributes('aria-current') === 'page')!;
      expect(current.text()).toBe('All');
      expect(current.classes()).toContain('bg-text');

      const notCurrent = links.find((link) => link.text() === 'Sweaters')!;
      expect(notCurrent.attributes('aria-current')).toBeUndefined();
      expect(notCurrent.classes()).not.toContain('bg-text');
    });
  });

  /**
   * Which collection the header describes: the `collection` `reference` field an
   * author picks in Studio, else the collection template's own route segment —
   * "field wins, route is the fallback", the same contract `collection-grid`
   * follows. The `collectionHandle` string field the block shipped with is
   * retired as of version 2 (Core keeps its content as `collectionHandle__v1`)
   * and is not read here even when an entry still carries it.
   */
  describe('the collection source', () => {
    it('describes the collection the reference names, over the route’s own', async () => {
      const wrapper = await mountHeader({
        variant: 'text-only',
        collection: { _type: 'collection', slug: 'the-winter-edit' },
      });
      expect(wrapper.text()).toContain('The winter edit');
      expect(wrapper.text()).not.toContain('Winter knitwear');
    });

    it('resolves a reference that carries a resolved slug beside its id', async () => {
      const wrapper = await mountHeader({
        variant: 'text-only',
        collection: {
          id: demoCollectionId('the-winter-edit')!,
          _type: 'collection',
          slug: 'the-winter-edit',
        },
      });
      expect(wrapper.text()).toContain('The winter edit');
    });

    it('falls back to the route when no collection is picked', async () => {
      const wrapper = await mountHeader({ variant: 'text-only' });
      expect(wrapper.text()).toContain('Winter knitwear');
    });

    it('ignores a retired collectionHandle an entry still carries', async () => {
      // The handle field is gone: a value left behind by the old schema must not
      // shadow the collection the route resolved, or a seeded collection page
      // would describe whichever collection the sample page once named.
      const wrapper = await mountHeader({
        variant: 'text-only',
        collectionHandle: 'the-winter-edit',
      });
      expect(wrapper.text()).toContain('Winter knitwear');
      expect(wrapper.text()).not.toContain('The winter edit');
    });

    it('falls back to its own fields while the picked collection is known only by id', async () => {
      // A page builder draft overlay, or a depth-0 read: `catalog.collection()`
      // has no key but the handle, so nothing resolves and the block shows what
      // the author typed rather than an error.
      const source = createDemoStorefront();
      source.route.collectionHandle = null;
      const wrapper = await mountHeader(
        {
          variant: 'text-only',
          title: 'Sale',
          collection: { id: '00000000-0000-4000-8000-000000000000', _type: 'collection' },
        },
        source
      );
      expect(wrapper.text()).toContain('Sale');
      expect(await axe(wrapper.element)).toHaveNoViolations();
    });
  });

  describe('image variant fallback', () => {
    it('renders the text-only layout with no <img> when neither the field nor the store has an image', async () => {
      const source = createDemoStorefront();
      source.route.collectionHandle = null;
      const wrapper = await mountHeader({ variant: 'image', title: 'Sale' }, source);
      expect(wrapper.find('img').exists()).toBe(false);
      expect(wrapper.text()).toContain('Sale');
    });

    it("falls back to the category's own image on a category page", async () => {
      const source = createDemoStorefront({ categoryPath: 'knitwear' });
      const category = { id: 'c', slug: 'knitwear', title: 'Knitwear', path: 'knitwear' };
      const image = { src: '/category.jpg', alt: 'Folded knitwear' };
      source.catalog.category = () =>
        ({
          data: ref({ ...category, image, ancestors: [], children: [] }),
          pending: ref(false),
          error: ref(null),
        }) as unknown as StorefrontResult<never>;
      const wrapper = await mountHeader({ variant: 'image', scope: 'category' }, source);
      expect(wrapper.get('img').attributes('alt')).toBe('Folded knitwear');
    });

    it("falls back to the collection's own image when the field is empty", async () => {
      const wrapper = await mountHeader(mock);
      expect(wrapper.find('img').exists()).toBe(true);
    });
  });

  /**
   * The header carries no volatile value of its own — a collection's title, description, image and
   * product count are content, and content changes rebuild the site (`StorefrontResult`'s doc
   * comment). What the prerender contract asks of it is the other half: never take away what the
   * page already shows. It has no skeleton and no error branch at all, which is the whole of it —
   * this is the test that keeps it that way.
   */
  describe('the prerender contract', () => {
    function headerSource(): {
      source: StorefrontSource;
      loading: Ref<boolean>;
      error: Ref<string | null>;
    } {
      const base = createDemoStorefront();
      const loading = ref(false);
      const error = ref<string | null>(null);
      const info: StorefrontCollectionInfo = {
        handle: 'winter-knitwear',
        title: 'Winter knitwear',
        description: 'Prerendered description.',
        image: null,
        productCount: 48,
      };
      const result = {
        data: ref(info),
        pending: ref(false),
        loading,
        error,
        revalidating: ref(new Set()),
        refresh: async () => {},
      } as unknown as StorefrontResult<StorefrontCollectionInfo>;
      return {
        source: { ...base, catalog: { ...base.catalog, collection: () => result } },
        loading,
        error,
      };
    }

    it('keeps the prerendered title, description and count while the read reloads or fails', async () => {
      const { source, loading, error } = headerSource();
      const wrapper = await mountHeader(bare, source);
      expect(wrapper.text()).toContain('Winter knitwear');

      loading.value = true;
      error.value = 'gateway exploded';
      await flushPromises();

      expect(wrapper.text()).toContain('Winter knitwear');
      expect(wrapper.text()).toContain('Prerendered description.');
      expect(wrapper.text()).toContain('48');
      expect(wrapper.text()).not.toContain(enUS.storefront.loading);
      expect(wrapper.text()).not.toContain(enUS.storefront.error);
      expect(wrapper.find('.eldra-skeleton').exists()).toBe(false);
    });
  });
});
