// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { axe } from '../support/axe';
import {
  expectPageLandmarks,
  expectSkipLinkLandsAfterTheHeader,
  mountPage,
  mountPageWithSkipLink,
  type PageFixture,
} from '../support/mountPage';
import { DEMO_STORE } from '../../app/storefront/demoData';
import { DEMO_SOURCE_KEY, demoProvides, type DemoSource } from '../../stories/support/demoProvides';

/** Every sample page (`pages/*.page.json`) as a whole: what no block can answer for alone. */
const pages = Object.entries(
  import.meta.glob<PageFixture>('../../pages/*.page.json', { eager: true, import: 'default' })
).map(([path, page]) => [path.split('/').at(-1)!.replace('.page.json', ''), page] as const);

/** The category page takes its heading from its address. */
const shopAt = (page: PageFixture): DemoSource =>
  demoProvides({ categoryPath: page.template === 'category' ? DEMO_STORE.categoryPath : null })
    .provide[DEMO_SOURCE_KEY] as DemoSource;

describe.each(pages)('the %s page', (_name, page) => {
  it.each(['en-US', 'is-IS'])('has no axe violation in %s', async (locale) => {
    const wrapper = await mountPage(page, {
      attachTo: document.body,
      locale,
      storefront: shopAt(page),
    });
    expect(await axe(wrapper.element.parentElement!)).toHaveNoViolations();
    wrapper.unmount();
  });

  it('has one h1, and no heading skips a level', async () => {
    const wrapper = await mountPage(page, { storefront: shopAt(page) });
    const levels = wrapper
      .findAll('h1, h2, h3, h4, h5, h6')
      .map(({ element }) => +element.tagName[1]!);
    expect(levels.filter((level) => level === 1)).toHaveLength(1);
    // The order of a header's or footer's headings is not the content's.
    const main = [...wrapper.element.querySelectorAll('main :is(h1, h2, h3, h4, h5, h6)')].map(
      ({ tagName }) => +tagName[1]!
    );
    expect(main.filter((level, at) => level > (main[at - 1] ?? 0) + 1)).toEqual([]);
  });

  it('has the three landmarks, and the skip link passes the header', async () => {
    expectPageLandmarks(await mountPage(page, { storefront: shopAt(page) }));
    const wrapper = await mountPageWithSkipLink(page);
    expectSkipLinkLandsAfterTheHeader(wrapper);
    wrapper.unmount();
  });

  it('gives no id twice', async () => {
    const wrapper = await mountPage(page, { storefront: shopAt(page) });
    const ids = wrapper.findAll('[id]').map(({ element }) => element.id);
    expect(ids.filter((id, at) => ids.indexOf(id) !== at)).toEqual([]);
  });
});
