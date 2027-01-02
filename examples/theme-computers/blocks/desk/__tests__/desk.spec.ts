import { describe, expect, it, vi } from 'vitest';
import {
  addInTurn,
  afterAdding,
  openingState,
  readKept,
  toggled,
  totalOf,
  type DeskThing,
} from '../desk';
import { assignPlaces, PLACES, placeStyle } from '../places';

const thing = (handle: string, more: Partial<DeskThing> = {}): DeskThing => ({
  handle,
  price: 10,
  soldOut: false,
  ...more,
});
const EIGHT = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((handle) => thing(handle));

describe('what is on the desk', () => {
  it('is the first six at the start, when the shop does not say', () => {
    expect(openingState(EIGHT).chosen).toEqual(['a', 'b', 'c', 'd', 'e', 'f']);
  });
  it('is what the shop says at the start, without what is sold out', () => {
    const things = [
      thing('a', { onDesk: false }),
      thing('b', { onDesk: true }),
      thing('c', { onDesk: true, soldOut: true }),
    ];
    expect(openingState(things).chosen).toEqual(['b']);
  });
  it('is what the visitor left there, without what the shop no longer has', () => {
    expect(openingState(EIGHT, ['h', 'gone']).chosen).toEqual(['h']);
    expect(openingState(EIGHT, []).chosen).toEqual([]);
  });
  it('changes with a press, and back with another', () => {
    const start = openingState(EIGHT);
    const without = toggled(start, EIGHT, 'a');
    expect(without.chosen).not.toContain('a');
    expect(toggled(without, EIGHT, 'a').chosen).toContain('a');
  });
  it('does not change for what is sold out, nor while the cart is being filled', () => {
    const things = [thing('a'), thing('b', { soldOut: true })];
    const start = openingState(things);
    expect(toggled(start, things, 'b')).toBe(start);
    const adding = { ...start, status: 'adding' as const };
    expect(toggled(adding, things, 'a')).toBe(adding);
  });
  it('comes to the sum of what can be bought, to the penny', () => {
    const things = [
      thing('a', { price: 0.1 }),
      thing('b', { price: 0.2 }),
      thing('c', { price: 5, soldOut: true }),
    ];
    expect(totalOf({ chosen: ['a', 'b', 'c'], status: 'ready' }, things)).toEqual({
      count: 2,
      amount: 0.3,
    });
    expect(totalOf({ chosen: [], status: 'ready' }, things)).toEqual({ count: 0, amount: 0 });
  });
});

describe('filling the cart', () => {
  it('goes one at a time, and one that fails does not stop the rest', async () => {
    const order: string[] = [];
    const add = vi.fn(async (name: string) => {
      order.push(`${name} starts`);
      await Promise.resolve();
      order.push(`${name} ends`);
      if (name === 'c') throw new Error('no answer');
      return name !== 'b';
    });
    expect(await addInTurn(['a', 'b', 'c', 'd'], add)).toEqual(['b', 'c']);
    expect(order.slice(0, 4)).toEqual(['a starts', 'a ends', 'b starts', 'b ends']);
    expect(add).toHaveBeenCalledTimes(4);
  });
  it('leaves only what did not make it, so that a second try adds nothing twice', () => {
    const adding = { chosen: ['a', 'b', 'c'], status: 'adding' as const };
    expect(afterAdding(adding, adding.chosen, ['b'])).toEqual({ chosen: ['b'], status: 'ready' });
    expect(afterAdding(adding, ['b'], [])).toEqual({ chosen: ['a', 'c'], status: 'ready' });
    expect(afterAdding(adding, adding.chosen, [])).toEqual({
      chosen: ['a', 'b', 'c'],
      status: 'added',
    });
  });
});

it('reads what was kept, and nothing of what was not kept by the desk', () => {
  expect(readKept('["a"]')).toEqual(['a']);
  expect([null, '{', '"a"', '[1]'].map(readKept)).toEqual([null, null, null, null]);
});

describe('the places', () => {
  it('moves the second of two that want the same to the next one free', () => {
    expect(assignPlaces(['left', 'left', undefined])).toEqual([
      'left',
      'front-centre',
      'front-right',
    ]);
  });
  it('has one for each of eight, whatever was asked for', () => {
    const places = assignPlaces(['far-right', null, 'nowhere', '', 'left', null, null, null]);
    expect(new Set(places).size).toBe(8);
  });
  it('lays a cut-out and a photo on the same place, each in its own size', () => {
    for (const place of Object.keys(PLACES) as Array<keyof typeof PLACES>) {
      expect(placeStyle(place, true)['--width']).not.toBe(placeStyle(place, false)['--width']);
    }
  });
});
