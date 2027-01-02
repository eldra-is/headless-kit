import { ref } from 'vue';

/** What did not make it into the cart when several things were added, for the cart to say. */
export interface NotAdded {
  names: string[];
  retry(): Promise<void>;
}
const notAdded = ref<NotAdded | null>(null);
export const useNotAdded = () => notAdded;
