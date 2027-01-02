import { describe, expect, it } from 'vitest';
import { waveAt } from '../parts/wave';

const edgeOf = (shape: string): number[] =>
  shape
    .slice('polygon('.length, -1)
    .split(',')
    .slice(0, -2)
    .map((point) => parseFloat(point));

describe('the wave of the menu', () => {
  it.each([1710, 390])('covers nothing at first and everything at the end, %i wide', (width) => {
    expect(Math.min(...edgeOf(waveAt(0, false, width)))).toBeGreaterThanOrEqual(100);
    expect(Math.max(...edgeOf(waveAt(1, false, width)))).toBeLessThanOrEqual(0);
    expect(Math.max(...edgeOf(waveAt(0, true, width)))).toBeLessThanOrEqual(0);
    expect(Math.min(...edgeOf(waveAt(1, true, width)))).toBeGreaterThanOrEqual(100);
  });

  it('bends on its way, and has as many points all the time', () => {
    const midway = edgeOf(waveAt(0.28, false, 1710));
    expect(Math.max(...midway) - Math.min(...midway)).toBeGreaterThan(8);
    expect(edgeOf(waveAt(0, false, 1710))).toHaveLength(midway.length);
  });
});
