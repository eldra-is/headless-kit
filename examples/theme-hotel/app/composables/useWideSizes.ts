import { computed } from 'vue';
import { useEldraLook } from '@eldrajs/theme-vue';

/** `sizes` of a picture over two columns of three, which the bold look draws from edge to edge. */
export function useWideSizes(step = '43.8125rem') {
  const look = useEldraLook();
  return computed(() => (look.value === 'bold' ? '100vw' : `(min-width: ${step}) 66vw, 100vw`));
}
