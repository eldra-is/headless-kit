/** A fact of a product, as a comparison reads it. */
export interface ComparedFact {
  label: string;
  value: string;
}

/** As many as fit side by side. */
export const MAX_COMPARED = 4;
/** With fewer there is nothing to compare. */
export const MIN_COMPARED = 2;

export interface ComparedProduct {
  handle: string;
  title: string;
  image: string | null;
  /** The address of the top category it belongs under, and null when that could not be told. */
  department: string | null;
}

export type Added =
  | { outcome: 'added' | 'already'; products: ComparedProduct[] }
  | { outcome: 'full' | 'other-department' };

/** A comparison holds products of one top category, because their facts are the same ones. */
export function addProduct(products: readonly ComparedProduct[], product: ComparedProduct): Added {
  if (products.some(({ handle }) => handle === product.handle)) {
    return { outcome: 'already', products: [...products] };
  }
  const other = products.some(
    ({ department }) =>
      department !== null && product.department !== null && department !== product.department
  );
  if (other) return { outcome: 'other-department' };
  if (products.length >= MAX_COMPARED) return { outcome: 'full' };
  return { outcome: 'added', products: [...products, product] };
}

export function withoutProduct(
  products: readonly ComparedProduct[],
  handle: string
): ComparedProduct[] {
  return products.filter((product) => product.handle !== handle);
}

/** What was kept in the browser, or nothing at all when it is not a comparison. */
export function readProducts(stored: string | null): ComparedProduct[] {
  try {
    const list: unknown = JSON.parse(stored ?? '[]');
    if (!Array.isArray(list)) return [];
    return list
      .filter(
        (one: Partial<ComparedProduct> | null): one is ComparedProduct =>
          typeof one?.handle === 'string' && typeof one.title === 'string'
      )
      .slice(0, MAX_COMPARED)
      .map(({ handle, title, image, department }) => ({
        handle,
        title,
        image: typeof image === 'string' ? image : null,
        department: typeof department === 'string' ? department : null,
      }));
  } catch {
    return [];
  }
}

/** The products an address names: `?p=slug,slug`. */
export function handlesIn(query: readonly string[] | undefined): string[] {
  const handles = (query ?? []).flatMap((value) => value.split(',')).map((one) => one.trim());
  return [...new Set(handles.filter((one) => one !== ''))].slice(0, MAX_COMPARED);
}

export const compareHref = (handles: readonly string[]): string =>
  `/compare?p=${handles.map(encodeURIComponent).join(',')}`;

export interface CompareRow {
  label: string;
  /** One for each product, null where it says nothing of this. */
  values: Array<string | null>;
  same: boolean;
}

const plain = (text: string): string => text.trim().replace(/\s+/g, ' ').toLowerCase();

/**
 * The facts of the products side by side, matched on their name whatever its case. They stand in the
 * order the shop chose, then in the order of the first product that has each.
 */
export function compareRows(
  facts: ReadonlyArray<readonly ComparedFact[]>,
  order: readonly string[] = []
): CompareRow[] {
  const labels = new Map<string, string>();
  for (const label of order) {
    if (facts.some((specs) => specs.some((spec) => plain(spec.label) === plain(label)))) {
      labels.set(plain(label), label.trim());
    }
  }
  for (const { label } of facts.flat()) {
    if (!labels.has(plain(label))) labels.set(plain(label), label.trim());
  }
  return [...labels].map(([key, label]) => {
    const values = facts.map(
      (specs) => specs.find((spec) => plain(spec.label) === key)?.value.trim() ?? null
    );
    return { label, values, same: isSame(values) };
  });
}

/** Whether every product says the same; one that says nothing differs from one that does. */
export function isSame(values: ReadonlyArray<string | null>): boolean {
  return new Set(values.map((value) => (value === null ? null : plain(value)))).size <= 1;
}
