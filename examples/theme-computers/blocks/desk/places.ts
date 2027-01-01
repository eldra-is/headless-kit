/** Where a thing lies on the desk, in percent of it: how far in, how far down, how wide. */
type Spot = readonly [left: number, top: number, width: number];

interface PlaceShape {
  /** A cut-out picture, on a wide desk and on the square one of a phone. */
  free: Spot;
  freePhone: Spot;
  /** An ordinary photo on a white tile. */
  tile: Spot;
  tilePhone: Spot;
  /** How many times wider than high the tile is. */
  ratio: number;
  /** How far the picture itself and the tile are turned, in degrees. */
  turn: number;
  tileTurn: number;
}

const shape = (
  free: Spot,
  freePhone: Spot,
  tile: Spot,
  tilePhone: Spot,
  tileTurn: number,
  { ratio = 1, turn = 0 } = {}
): PlaceShape => ({ free, freePhone, tile, tilePhone, ratio, turn, tileTurn });

/** In the order a thing without a place of its own is given one. */
export const PLACES = {
  'front-centre': shape([25, 60, 43], [5, 64, 66], [22, 59, 39], [3, 66, 60], -2, { ratio: 2.05 }),
  'front-right': shape([70.5, 61, 14.5], [75, 66, 21], [64, 57, 20], [67, 65, 30], 4),
  left: shape([-4, 47, 28], [2, 29, 42], [-6, 42, 24.5], [2, 31, 34], -5),
  'back-right': shape([71, 14, 24], [59, 38, 37], [71, 5, 27], [59, 35, 38], 3, { ratio: 1.45 }),
  'back-centre-left': shape([25.5, 15, 15], [7, 1, 21], [20, 7, 20], [3, 2, 26], 3),
  'back-centre': shape([49, 4, 12.5], [40, 3, 18], [44.5, 4, 22], [33, 1, 29], -3, { turn: 14 }),
  'back-left': shape([2, 4, 12], [42, 38, 14], [0, 3, 16], [39, 37, 18], 4),
  'far-right': shape([85.5, 62, 13], [69, 6, 26], [86, 62, 15], [67, 4, 28], -4),
} satisfies Record<string, PlaceShape>;

export type Place = keyof typeof PLACES;
const ORDER = Object.keys(PLACES) as Place[];

/** One place for each thing: the one asked for, or the next that is free. */
export function assignPlaces(wanted: ReadonlyArray<string | null | undefined>): Place[] {
  const taken = new Set<Place>();
  const given = wanted.map((name) => {
    const place = ORDER.find((one) => one === name);
    if (place === undefined || taken.has(place)) return null;
    taken.add(place);
    return place;
  });
  return given.map((place) => {
    if (place !== null) return place;
    const next = ORDER.find((one) => !taken.has(one))!;
    taken.add(next);
    return next;
  });
}

export function placeStyle(place: Place, isCutOut: boolean): Record<string, string> {
  const { free, freePhone, tile, tilePhone, ratio, turn, tileTurn } = PLACES[place];
  const [left, top, width] = isCutOut ? free : tile;
  const [phoneLeft, phoneTop, phoneWidth] = isCutOut ? freePhone : tilePhone;
  return {
    '--left': `${left}%`,
    '--top': `${top}%`,
    '--width': `${width}%`,
    '--phone-left': `${phoneLeft}%`,
    '--phone-top': `${phoneTop}%`,
    '--phone-width': `${phoneWidth}%`,
    '--ratio': String(ratio),
    '--turn': `${isCutOut ? turn : tileTurn}deg`,
  };
}
