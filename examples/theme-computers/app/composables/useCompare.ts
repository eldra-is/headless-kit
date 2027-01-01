import { computed, getCurrentInstance, onMounted, ref, type ComputedRef, type Ref } from 'vue';
import {
  addProduct,
  readProducts,
  withoutProduct,
  type ComparedProduct,
} from '../storefront/compare';
import { useProductRead } from './useProductRead';

export const COMPARED_KEY = 'eldra.storefront.compare';

/** What stands in the way of the last product ticked: no room, or it is of another kind. */
export type CompareProblem =
  | { kind: 'full' }
  | { kind: 'other-department'; product: ComparedProduct };

/** Shared by the page's blocks, and written in the browser alone, so no render of another visitor's. */
const products = ref<ComparedProduct[]>([]);
/** Without storage the comparison lasts as long as the visit, and what is in memory is all there is. */
let isStored = true;
const problem = ref<CompareProblem | null>(null);

function keep(next: ComparedProduct[]): void {
  products.value = next;
  problem.value = null;
  try {
    localStorage.setItem(COMPARED_KEY, JSON.stringify(next));
    isStored = true;
  } catch {
    isStored = false;
  }
}
function read(): void {
  if (!isStored) return;
  try {
    products.value = readProducts(localStorage.getItem(COMPARED_KEY));
  } catch {
    isStored = false;
  }
}

export interface Compare {
  products: Ref<ComparedProduct[]>;
  problem: Ref<CompareProblem | null>;
  handles: ComputedRef<string[]>;
  has(handle: string): boolean;
  toggle(product: Omit<ComparedProduct, 'department'>): Promise<void>;
  remove(handle: string): void;
  clear(): void;
  /** Begins again with the product that did not belong with the others. */
  startOver(): void;
  /** Leaves the comparison as it was. */
  dismiss(): void;
}

/** The products a visitor is comparing, kept in their browser and shared by every block of the page. */
export function useCompare(): Compare {
  const readProduct = useProductRead();
  // A built page is the same for everyone, so what is kept in the browser comes after the first render.
  if (getCurrentInstance() !== null) onMounted(read);

  return {
    products,
    problem,
    handles: computed(() => products.value.map(({ handle }) => handle)),
    has: (handle) => products.value.some((product) => product.handle === handle),
    async toggle(product) {
      if (products.value.some(({ handle }) => handle === product.handle)) {
        keep(withoutProduct(products.value, product.handle));
        return;
      }
      const department = (await readProduct(product.handle))?.categoryTrail[0]?.href ?? null;
      const wanted = { ...product, department };
      const added = addProduct(products.value, wanted);
      if ('products' in added) keep(added.products);
      else if (added.outcome === 'full') problem.value = { kind: 'full' };
      else problem.value = { kind: 'other-department', product: wanted };
    },
    remove: (handle) => keep(withoutProduct(products.value, handle)),
    clear: () => keep([]),
    startOver() {
      if (problem.value?.kind === 'other-department') keep([problem.value.product]);
    },
    dismiss: () => (problem.value = null),
  };
}
