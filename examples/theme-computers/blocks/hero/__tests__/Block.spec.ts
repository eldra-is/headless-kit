// @vitest-environment jsdom
import { mount } from '@vue/test-utils';
import { expect, it } from 'vitest';
import { axe } from '../../../test/support/axe';
import { mountOptions } from '../../../test/support/mountBlock';
import Block from '../Block.vue';
import preview from '../preview.json';

const draw = (data: Record<string, unknown>, locale = 'en-US') =>
  mount(Block, {
    ...mountOptions({ entry: { id: 'hero', data } }, { locale }),
    attachTo: document.body,
  });
const ACCESSIBLE = [
  preview,
  { ...preview, pictureStyle: 'photo', sides: preview.sides.slice(0, 1) },
  { ...preview, picture: undefined, sides: [] },
  {},
];

it('has no axe violation with and without its picture, its buttons and its ways in', async () => {
  for (const data of ACCESSIBLE) {
    const hero = draw(data);
    expect(await axe(hero.element)).toHaveNoViolations();
    hero.unmount();
  }
});

it('is the heading of the page, in the words of the theme until the shop has its own', () => {
  expect(draw(preview).get('h1').text()).toBe(preview.heading);
  const [english, icelandic] = ['en-US', 'is-IS'].map((locale) =>
    draw({}, locale).get('h1').text()
  );
  expect(english).not.toBe('');
  expect(icelandic).not.toBe(english);
});

it('has every button and way in as one link that the keyboard reaches, in the order they are read', () => {
  const links = draw(preview).findAll<HTMLAnchorElement>('a');
  expect(links.map((link) => link.attributes('href'))).toEqual(
    [...preview.buttons, ...preview.sides].map(({ link }) => link.url)
  );
  for (const link of links) {
    link.element.focus();
    expect(document.activeElement).toBe(link.element);
  }
  expect(links.at(-1)!.text()).toContain(preview.sides.at(-1)!.label);
});

it('takes two of each, and leaves out what leads nowhere', () => {
  const many = draw({
    buttons: [...preview.buttons, ...preview.buttons],
    sides: [{ label: 'Nowhere' }, ...preview.sides, ...preview.sides],
  });
  expect(many.findAll('.hero-button')).toHaveLength(2);
  expect(many.findAll('.hero-side').map((side) => side.text())).not.toContain('Nowhere');
  expect(many.get('.hero').attributes('data-sides')).toBe('2');
});

it('names a link to a page of the theme by itself, and has no empty list beside it', () => {
  const plain = draw({ buttons: [{ link: { kind: 'url', url: '/products' } }] });
  expect(plain.get('.hero-button').text()).not.toBe('');
  expect(plain.find('ul').exists()).toBe(false);
  expect(plain.find('img').exists()).toBe(false);
});
