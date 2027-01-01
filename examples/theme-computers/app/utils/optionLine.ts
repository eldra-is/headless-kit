/** A name as the shop's own words and the platform's key of it compare: "Skjár" and "skjar" are one. */
const keyOf = (name: string): string =>
  name
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9þðæ]+/g, '-')
    .replace(/^-|-$/g, '');

/** "Svartur" reads "svartur" in the middle of a line; "Wi-Fi" and "USB-C" stay as they are. */
const inLine = (value: string, index: number): string =>
  index > 0 && /^\p{Lu}[\p{Ll}\s]+$/u.test(value)
    ? value.charAt(0).toLocaleLowerCase() + value.slice(1)
    : value;

const MAX_SHOWN = 3;

/** What a card says under the name of a product: the first value of each option, in the order asked for. */
export function optionLine(
  values: Readonly<Record<string, readonly string[]>> | undefined,
  wanted: readonly string[] = []
): string {
  const all = Object.entries(values ?? {});
  const names = wanted.map(keyOf).filter((name) => name !== '');
  const shown =
    names.length === 0
      ? all
      : names.flatMap((name) => all.filter(([key]) => keyOf(key) === name).slice(0, 1));
  return shown
    .flatMap(([, [first]]) => (first === undefined ? [] : [first]))
    .slice(0, MAX_SHOWN)
    .map(inLine)
    .join(', ');
}
