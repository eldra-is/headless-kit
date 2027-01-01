// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import OtherRooms from '../Block.vue';
import { mountHotel, room, textsOf } from '../../../test/support/mountHotel';

const pages = [
  room('small', 'Small room', 1),
  room('large', 'Large room', 2),
  room('suite', 'Suite', 3),
];
const names = (currentPath?: string, locale?: string) =>
  textsOf(
    mountHotel(OtherRooms, { heading: 'The other rooms' }, { pages, currentPath, locale }),
    'h3'
  );

afterEach(() => {
  document.body.innerHTML = '';
});

describe('the other rooms', () => {
  it.each([
    ['/small', ['Large room', 'Suite']],
    ['/large', ['Small room', 'Suite']],
    ['/suite', ['Small room', 'Large room']],
  ])('on %s leave out the room the page is about', (path, others) => {
    expect(names(path)).toEqual(others);
  });

  it('are all of them on a page that is no room', () => {
    expect(names('/rooms')).toEqual(['Small room', 'Large room', 'Suite']);
  });

  it('draw nothing when the only room is the one on the page', () => {
    const wrapper = mountHotel(
      OtherRooms,
      { heading: 'The other rooms' },
      { pages: [room('large', 'Large room')], currentPath: '/large' }
    );
    expect(wrapper.text()).toBe('');
  });
});
