// @vitest-environment jsdom
import { PUBLISHED_PAGES_KEY } from '@eldrajs/theme-vue';
import type { EntryDoc } from '@eldrajs/theme-core';
import { mount, type VueWrapper } from '@vue/test-utils';
import { nextTick, ref } from 'vue';
import { afterEach, describe, expect, it } from 'vitest';
import { axe } from '../../../test/support/axe';
import { mountOptions } from '../../../test/support/mountBlock';
import { CLOCK_KEY } from '../../../app/news/keys';
import { DEMO_NOW, demoPagesSource } from '../../../stories/support/demoProvides';
import { newSite } from '../../../stories/support/newsSite';
import Block from '../Block.vue';

const open: VueWrapper[] = [];
afterEach(() => open.splice(0).forEach((wrapper) => wrapper.unmount()));

function draw(
  data: Record<string, unknown> = {},
  {
    site,
    today = ref<string | null>(DEMO_NOW),
    locale = 'en-US',
  }: {
    site?: (locale: string) => EntryDoc[];
    today?: ReturnType<typeof ref<string | null>>;
    locale?: string;
  } = {}
) {
  const { props, global } = mountOptions({ entry: { id: 'front', data } }, { locale });
  global.provide[PUBLISHED_PAGES_KEY] = demoPagesSource(site);
  global.provide[CLOCK_KEY] = { now: ref(DEMO_NOW), today };
  const wrapper = mount(Block, { props, global, attachTo: document.body } as never) as VueWrapper;
  open.push(wrapper);
  return wrapper;
}
const headings = (wrapper: VueWrapper) => wrapper.findAll('h1, h2, h3').map((each) => each.text());

describe('the front page', () => {
  it('names the site to a screen reader, and says each story once', () => {
    const wrapper = draw();
    expect(wrapper.get('h1').text()).toBe('Steinsnar, news from town');
    expect(draw({}, { locale: 'is-IS' }).get('h1').text()).toBe('Steinsnar, fréttir úr bænum');
    const links = wrapper.findAll('h2 a, h3 a').map((link) => link.attributes('href'));
    expect(links).toHaveLength(14);
    expect(new Set(links).size).toBe(links.length);
  });

  it('shows the time of a story from today once it runs in a browser, and never as it is built', async () => {
    const today = ref<string | null>(null);
    const wrapper = draw({}, { today });
    const times = () =>
      wrapper
        .findAll('ul time')
        .slice(0, 3)
        .map((time) => time.text());
    expect(times()).toEqual(['14 January', '14 January', '14 January']);
    today.value = DEMO_NOW;
    await nextTick();
    expect(times()).toEqual(['11:05', '10:20', '9:30']);
  });

  it('takes the headings of the editor, and leaves out what is turned off', () => {
    const wrapper = draw({ latestHeading: 'Just in', peopleHeading: 'Faces', showOpinion: false });
    expect(headings(wrapper)).toEqual(expect.arrayContaining(['Just in', 'Faces']));
    expect(headings(wrapper)).not.toContain('Opinion');
    expect(headings(draw({ showPeople: false }))).not.toContain('People in town');
  });

  it('is calm on a new site: three stories and no picture', async () => {
    const wrapper = draw({}, { site: newSite });
    expect(headings(wrapper)).toEqual([
      'Steinsnar, news from town',
      'School starts at nine this winter',
      'Turn the benches to the sea',
      'The horse follows her to the shop',
    ]);
    expect(wrapper.find('img').exists()).toBe(false);
    expect(await axe(wrapper.element.parentElement!)).toHaveNoViolations();
  });

  it('says that the first story is coming when there is none', () => {
    const wrapper = draw({}, { site: () => [] });
    expect(headings(wrapper)).toEqual([
      'Steinsnar, news from town',
      'The first story is on its way',
    ]);
  });

  it('has empty alt texts, for the headline is the link', () => {
    expect(
      draw()
        .findAll('img')
        .every((image) => image.attributes('alt') === '')
    ).toBe(true);
  });
});
