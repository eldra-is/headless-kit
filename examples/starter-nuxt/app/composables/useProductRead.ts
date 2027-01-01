import { nextTick, ref, watch } from 'vue';
import { useStorefront } from './useStorefront';
import type { StorefrontProduct } from '../storefront/types';

/**
 * Reads one product when something is pressed, for a card that needs more than its row says. Nothing
 * is read on the server or on load, and one product is read at a time.
 */
export function useProductRead(): (handle: string) => Promise<StorefrontProduct | null> {
  const handle = ref<string | null>(null);
  const result = useStorefront().catalog.product(handle);
  let last: Promise<unknown> = Promise.resolve();

  async function read(wanted: string): Promise<StorefrontProduct | null> {
    handle.value = wanted;
    await nextTick();
    const settled = (): boolean =>
      !result.loading.value &&
      (result.data.value?.handle === wanted || result.error.value !== null);
    if (!settled()) {
      await new Promise<void>((resolve) => {
        const stop = watch(
          () => [result.loading.value, result.data.value, result.error.value],
          () => {
            if (!settled()) return;
            stop();
            resolve();
          }
        );
      });
    }
    const product = result.data.value;
    return product !== null && product.handle === wanted ? product : null;
  }

  return (wanted) => {
    const mine = last.then(() => read(wanted));
    last = mine;
    return mine;
  };
}
