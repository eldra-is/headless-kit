// @vitest-environment jsdom
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { mountOptions } from '../../../test/support/mountBlock';
import Block from '../Block.vue';
import preview from '../preview.json';

const draw = (data: Record<string, unknown>, supported = ['en-US', 'is-IS']) =>
  mount(
    Block,
    mountOptions(
      { entry: { id: 'footer', data: { brandText: 'Steinsnar', ...preview, ...data } } },
      { locales: { active: 'en-US', default: 'en-US', supported } as never }
    ) as never
  );

describe('the footer', () => {
  it('ends with the other language, in its own words', () => {
    const last = draw({}).findAll('nav a').at(-1)!;
    expect([last.text(), last.attributes('lang'), last.attributes('hreflang')]).toEqual([
      'Íslenska',
      'is-IS',
      'is-IS',
    ]);
  });

  it('has no language link on a site in one language, or when it is turned off', () => {
    expect(draw({}, ['en-US']).findAll('nav a')).toHaveLength(preview.links.length);
    expect(draw({ showLocale: false }).findAll('nav a')).toHaveLength(preview.links.length);
  });

  it('has no navigation with nothing in it', () => {
    expect(draw({ links: [], showLocale: false }).find('nav').exists()).toBe(false);
  });
});
