// @vitest-environment node
import { expect, it, vi } from 'vitest';
import { differsEveryTime } from './support/templateLook';

const draws = (...differing: number[]) => {
  const compare = vi.fn<() => Promise<{ differing: number }>>();
  for (const pixels of differing) compare.mockResolvedValueOnce({ differing: pixels });
  return compare;
};

it('takes a page as drawn otherwise only when every draw of it differs', async () => {
  expect(await differsEveryTime(draws(38, 41, 7))).toEqual({ differing: 7 });
});

it('takes a page that came out the same once as the same, and draws it no further', async () => {
  const compare = draws(38, 0);
  expect(await differsEveryTime(compare)).toBeNull();
  expect(compare).toHaveBeenCalledTimes(2);
});
