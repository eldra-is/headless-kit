/** Where each tool hangs: a long one takes the height of two. */
export interface Arrangement {
  /** `grid-template-columns` of the wide wall, filled column by column. */
  columns: string;
  /** `grid-template-columns` on a phone, and the area of every tool there. */
  phoneColumns: string;
  phoneAreas: string[];
}

const LONG = 0.85;
const SHORT = 1.15;
/** The wall as it is drawn: three long tools, with two short ones between each. */
const DRAWN = {
  order: 'LSSLSSL',
  columns: '.95fr 1.15fr .75fr 1.15fr .8fr',
  phoneColumns: '.82fr .9fr 1.12fr',
};

export function arrange(longs: readonly boolean[]): Arrangement {
  const order = longs.map((long) => (long ? 'L' : 'S')).join('');
  const phone = phoneColumns(longs);
  const perBand = phone.length === 4 ? 2 : phone.length;
  const phoneAreas: string[] = [];
  phone.forEach((column, at) => {
    const rows = 6 / column.length;
    const top = Math.floor(at / perBand) * 6;
    column.forEach((item, place) => {
      phoneAreas[item] = [
        top + place * rows + 1,
        (at % perBand) + 1,
        top + (place + 1) * rows + 1,
        (at % perBand) + 2,
      ].join(' / ');
    });
  });
  if (order === DRAWN.order) {
    return { columns: DRAWN.columns, phoneColumns: DRAWN.phoneColumns, phoneAreas };
  }
  return {
    columns: wideColumns(longs),
    phoneColumns: `repeat(${perBand}, minmax(0, 1fr))`,
    phoneAreas,
  };
}

/** The tools of each column: long ones in pairs, short ones in threes, and the rest together. */
function phoneColumns(longs: readonly boolean[]): number[][] {
  const long = longs.flatMap((isLong, index) => (isLong ? [index] : []));
  const short = longs.flatMap((isLong, index) => (isLong ? [] : [index]));
  const rest = short.length % 3;
  const mixed =
    long.length % 2 === 1
      ? [...short.splice(short.length - rest - (rest === 1 ? 1 : 0), rest), long.pop()!]
      : short.splice(short.length - rest, rest);
  return [...inGroups(long, 2), ...inGroups(short, 3), mixed].filter(({ length }) => length > 0);
}

function inGroups(items: number[], size: number): number[][] {
  return Array.from({ length: Math.ceil(items.length / size) }, (_, at) =>
    items.slice(at * size, (at + 1) * size)
  );
}

/** One column for a long tool, one for every two short ones, in the order the grid fills them. */
function wideColumns(longs: readonly boolean[]): string {
  const columns: number[] = [];
  let open = false;
  for (const long of longs) {
    if (long) columns.push(LONG);
    else {
      if (!open) columns.push(SHORT);
      open = !open;
    }
  }
  return columns.map((width) => `${width}fr`).join(' ');
}
