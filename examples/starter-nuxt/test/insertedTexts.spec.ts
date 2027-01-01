import { describe, expect, it } from 'vitest';

/** What an author gets on inserting a block about the shop itself: nothing of the sample shop's. */
const mocks = import.meta.glob<{ default: unknown }>(
  '../blocks/{order-status,faq,rich-text,contact,form}/mock.json',
  { eager: true }
);

describe('a block about the shop, as it is inserted', () => {
  it.each(Object.entries(mocks))('%s says nothing of the sample shop', (_path, mock) => {
    expect(JSON.stringify(mock.default)).not.toMatch(
      /northwind|portland|oregon|knitwear|glaze|ceramic|wool|US orders|business days/i
    );
  });
});
