import { describe, expect, it } from 'vitest';
import { arrange } from '../arrange';

const from = (order: string) => arrange([...order].map((letter) => letter === 'L'));

function overlaps(areas: readonly string[]): boolean {
  const taken = new Set<string>();
  return areas.some((area) => {
    const [top, left, bottom] = area.split(' / ').map(Number) as [number, number, number];
    return Array.from({ length: bottom - top }, (_, at) => `${left}:${top + at}`).some((cell) => {
      const isTaken = taken.has(cell);
      taken.add(cell);
      return isTaken;
    });
  });
}

describe('arrange', () => {
  it('has the columns of the drawing for the drawn order', () => {
    expect(from('LSSLSSL')).toMatchObject({
      columns: '.95fr 1.15fr .75fr 1.15fr .8fr',
      phoneColumns: '.82fr .9fr 1.12fr',
    });
  });

  it('gives a long tool a column and two short ones another', () => {
    expect(from('LSSS').columns).toBe('0.85fr 1.15fr 1.15fr');
  });

  it.each(['S', 'L', 'SS', 'LS', 'LLL', 'SSSS', 'LSSLSSL', 'SSSSSSS', 'LLLLLLLL', 'LSLSLSLS'])(
    'gives every tool of %s a place of its own on a phone',
    (order) => {
      const { phoneAreas } = from(order);
      expect(phoneAreas.filter(Boolean)).toHaveLength(order.length);
      expect(overlaps(phoneAreas)).toBe(false);
    }
  );
});
