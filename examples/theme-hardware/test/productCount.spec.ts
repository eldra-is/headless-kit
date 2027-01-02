// @vitest-environment jsdom
import { mount } from '@vue/test-utils';
import { expect, it } from 'vitest';
import { h } from 'vue';
import { useProductCount } from '../app/composables/useProductCount';
import { mountOptions } from './support/mountBlock';

it.each([
  ['en-US', 0, 'See all results'],
  ['en-US', 2, 'See all results'],
  ['en-US', 3, 'More than 2 products'],
  ['is-IS', 2, 'Sjá allar niðurstöður'],
  ['is-IS', 12, 'Fleiri en 11 vörur'],
  ['is-IS', 22, 'Fleiri en 21 vara'],
])('says what a full answer knows, in %s with %i held', (locale, held, words) => {
  let said = '';
  const Reads = {
    setup() {
      said = useProductCount()(held, true);
      return () => h('p');
    },
  };
  mount(Reads, {
    global: mountOptions({ entry: { id: 'a', data: {} } }, { locale }).global as never,
  });
  expect(said).toBe(words);
});
