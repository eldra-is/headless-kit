// @vitest-environment jsdom
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { h } from 'vue';
import { useResultsMore } from '../../app/composables/useResultsMore';
import { mountOptions } from '../support/mountBlock';

function wording(locale: string): (held: number) => string {
  let say: (held: number) => string;
  const Reads = {
    setup() {
      say = useResultsMore();
      return () => h('p');
    },
  };
  mount(Reads, {
    global: mountOptions({ entry: { id: 'a', data: {} } }, { locale }).global as never,
  });
  return say!;
}

describe('the number of a full search answer', () => {
  it.each([
    ['en-US', 0, 'See all results'],
    ['en-US', 1, 'See all results'],
    ['en-US', 2, 'See all results'],
    ['en-US', 3, 'More than 2 results'],
    ['en-US', 22, 'More than 21 results'],
    ['is-IS', 2, 'Sjá allar niðurstöður'],
    ['is-IS', 3, 'Fleiri en 2 niðurstöður'],
    ['is-IS', 12, 'Fleiri en 11 niðurstöður'],
    ['is-IS', 22, 'Fleiri en 21 niðurstaða'],
    ['is-IS', 50, 'Fleiri en 49 niðurstöður'],
  ])('in %s with %i held', (locale, held, words) => {
    expect(wording(locale)(held)).toBe(words);
  });
});
