import { describe, expect, it } from 'vitest';
import {
  addProduct,
  compareHref,
  compareRows,
  handlesIn,
  isSame,
  readProducts,
  withoutProduct,
  type ComparedProduct,
} from '../../app/storefront/compare';

const product = (handle: string, department: string | null = 'laptops'): ComparedProduct => ({
  handle,
  title: handle.toUpperCase(),
  image: null,
  department,
});

describe('what is being compared', () => {
  const three = ['a', 'b', 'c'].map((handle) => product(handle));

  it('takes four, and says so when there is no room', () => {
    const four = addProduct(three, product('d'));
    expect(four).toMatchObject({ outcome: 'added' });
    expect(addProduct([...three, product('d')], product('e'))).toEqual({ outcome: 'full' });
  });
  it('takes products of one department, and any whose department nobody could tell', () => {
    expect(addProduct(three, product('s', 'sound'))).toEqual({ outcome: 'other-department' });
    expect(addProduct(three, product('s', null)).outcome).toBe('added');
  });
  it('holds each product once', () => {
    expect(addProduct(three, product('a'))).toEqual({ outcome: 'already', products: three });
    expect(withoutProduct(three, 'b').map(({ handle }) => handle)).toEqual(['a', 'c']);
  });
  it('reads back what it kept, and nothing else', () => {
    expect(readProducts(JSON.stringify(three))).toEqual(three);
    expect(readProducts(JSON.stringify([{ handle: 1 }, null, product('a')]))).toEqual([
      product('a'),
    ]);
    expect(['{', '{}', null].map(readProducts)).toEqual([[], [], []]);
  });
  it('is in the address, for a link to send to someone', () => {
    expect(compareHref(['a', 'b&c'])).toBe('/compare?p=a,b%26c');
    expect(handlesIn(['a, b', 'b,c,d,e'])).toEqual(['a', 'b', 'c', 'd']);
    expect(handlesIn(undefined)).toEqual([]);
  });
});

describe('the facts side by side', () => {
  const facts = [
    [
      { label: 'Screen', value: '15"' },
      { label: 'Weight', value: '1.8 kg' },
    ],
    [
      { label: 'weight', value: '1.8  KG' },
      { label: 'Ports', value: '2' },
    ],
  ];
  it('are matched on their name, and empty where a product says nothing', () => {
    expect(compareRows(facts)).toEqual([
      { label: 'Screen', values: ['15"', null], same: false },
      { label: 'Weight', values: ['1.8 kg', '1.8  KG'], same: true },
      { label: 'Ports', values: [null, '2'], same: false },
    ]);
  });
  it('stand in the order the shop chose, without a row nobody fills', () => {
    const labels = compareRows(facts, ['Ports', 'Battery', 'WEIGHT']).map(({ label }) => label);
    expect(labels).toEqual(['Ports', 'WEIGHT', 'Screen']);
  });
  it('differ when one says nothing and another does', () => {
    expect(isSame([null, null])).toBe(true);
    expect(isSame([null, '2'])).toBe(false);
  });
});
