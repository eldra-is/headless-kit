/** Which products of a list take two columns: the ones with a wide photo, where there is room, and never more
 *  than one in three. */
const WIDE = 1.3;
export const COLUMNS = 4;

interface Photographed {
  featuredImage?: { width?: number; height?: number } | null;
}
const isWide = ({ featuredImage }: Photographed): boolean =>
  (featuredImage?.width ?? 0) > WIDE * (featuredImage?.height ?? Infinity);

/** In a row that is swiped no two wide ones stand together, and the third is never one: the edge of the
 *  window would cut off its price and its heart. */
export function wideInRow(products: readonly Photographed[]): boolean[] {
  let wide = 0;
  let last = -2;
  return products.map((product, index) => {
    if (!isWide(product) || index === 2 || index - last < 2) return false;
    if (wide + 1 > Math.floor((index + 2) / 3)) return false;
    wide += 1;
    last = index;
    return true;
  });
}

/** The cells left in the last line of a grid. */
const cellsLeft = (wide: readonly boolean[]): number =>
  (COLUMNS - ((wide.length + wide.filter(Boolean).length) % COLUMNS)) % COLUMNS;

/** In a grid every line is filled; `tile` keeps the cells at the end, one or two when it can, for a picture. */
export function wideInGrid(
  products: readonly Photographed[],
  { complete, tile }: { complete: boolean; tile: boolean }
): { wide: boolean[]; tile: number } {
  let wides = 0;
  let used = 0;
  const wide = products.map((product, index) => {
    const fits = COLUMNS - (used % COLUMNS) >= 2;
    const takes = isWide(product) && fits && wides + 1 <= Math.ceil((index + 1) / 3);
    wides += takes ? 1 : 0;
    used += takes ? 2 : 1;
    return takes;
  });
  if (!complete) return { wide, tile: 0 };
  const isFilled = (cells: number): boolean => (tile ? cells === 1 || cells === 2 : cells === 0);
  const fitted = [...wide];
  while (!isFilled(cellsLeft(fitted)) && fitted.includes(true)) {
    fitted[fitted.lastIndexOf(true)] = false;
  }
  const result = isFilled(cellsLeft(fitted)) ? fitted : wide;
  return { wide: result, tile: tile ? cellsLeft(result) : 0 };
}
