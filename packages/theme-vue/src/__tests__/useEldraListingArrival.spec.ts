import { mount } from '@vue/test-utils';
import { defineComponent, h } from 'vue';
import { afterEach, describe, expect, it } from 'vitest';
import { LISTING_QUERY_ATTRIBUTE } from '@eldrajs/theme-core/listing-query';
import { useEldraListingArrival, type EldraListingArrival } from '../useEldraListingArrival';

afterEach(() => {
  document.documentElement.removeAttribute(LISTING_QUERY_ATTRIBUTE);
});

function mountListing(): { arrival: EldraListingArrival; text: () => string } {
  let arrival!: EldraListingArrival;
  const wrapper = mount(
    defineComponent({
      setup() {
        arrival = useEldraListingArrival();
        return () => h('p', arrival.arriving.value ? 'skeleton' : 'cards');
      },
    })
  );
  return { arrival, text: () => wrapper.text() };
}

describe('useEldraListingArrival', () => {
  it('takes the mark once mounted and holds arriving until end()', async () => {
    document.documentElement.setAttribute(LISTING_QUERY_ATTRIBUTE, 'price sort');
    const { arrival, text } = mountListing();
    expect(arrival.arriving.value).toBe(true);
    expect(arrival.keys.value).toEqual(['price', 'sort']);
    await Promise.resolve();
    expect(document.documentElement.hasAttribute(LISTING_QUERY_ATTRIBUTE)).toBe(false);
    expect(text()).toBe('skeleton');
    arrival.end();
    await Promise.resolve();
    expect(text()).toBe('cards');
  });

  it('never arrives on an unmarked page', () => {
    const { arrival } = mountListing();
    expect(arrival.arriving.value).toBe(false);
    expect(arrival.keys.value).toEqual([]);
  });
});
