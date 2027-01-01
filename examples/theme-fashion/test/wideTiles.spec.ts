import { describe, expect, it } from 'vitest';
import { COLUMNS, wideInGrid, wideInRow } from '../app/utils/wideTiles';

const tall = { featuredImage: { width: 800, height: 1100 } };
const wide = { featuredImage: { width: 1600, height: 1000 } };

describe('a row', () => {
  it('keeps the third at the width of the others, whose price would be cut off at the edge', () => {
    expect(wideInRow([tall, tall, wide, wide])).toEqual([false, false, false, true]);
  });

  it('never has two wide pictures together, or more than one in three', () => {
    const answer = wideInRow([wide, wide, wide, wide, wide, wide, wide, wide]);
    expect(answer.some((one, index) => one && answer[index + 1])).toBe(false);
    expect(answer.filter(Boolean).length).toBeLessThanOrEqual(3);
  });
  it('takes a picture without a size as a tall one', () => {
    expect(wideInRow([tall, { featuredImage: null }, {}, tall])).not.toContain(true);
  });
});

describe('a grid', () => {
  const cells = (answer: { wide: boolean[]; tile: number }) =>
    answer.wide.length + answer.wide.filter(Boolean).length + answer.tile;

  it('fills every line when it can, at any length', () => {
    for (let length = 1; length <= 24; length += 1) {
      const products = Array.from({ length }, (_, index) => (index % 3 === 1 ? wide : tall));
      const answer = wideInGrid(products, { complete: true, tile: true });
      expect(answer.tile).toBeLessThan(COLUMNS);
      let used = 0;
      for (const one of answer.wide) {
        if (one) expect(used % COLUMNS).toBeLessThan(COLUMNS - 1);
        used += one ? 2 : 1;
      }
      if (answer.tile > 0) expect(cells(answer) % COLUMNS).toBe(0);
    }
  });
  it('keeps no place for the picture while there is more to load', () => {
    expect(wideInGrid([tall, tall, tall], { complete: false, tile: true }).tile).toBe(0);
  });
});
