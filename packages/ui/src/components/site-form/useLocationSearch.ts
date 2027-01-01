import { onBeforeUnmount, onMounted, ref, type Ref } from 'vue';

/**
 * The address's query once the page is in a browser, and after every move that keeps the page. Back
 * and forward say so everywhere; a router's own move does where the browser has the Navigation API.
 */
export function useLocationSearch(): { search: Ref<string>; read: () => void } {
  const search = ref('');
  const read = (): void => {
    search.value = window.location.search;
  };
  const moves = (): EventTarget | undefined =>
    (window as Window & { navigation?: EventTarget }).navigation;
  onMounted(() => {
    read();
    window.addEventListener('popstate', read);
    moves()?.addEventListener('currententrychange', read);
  });
  onBeforeUnmount(() => {
    window.removeEventListener('popstate', read);
    moves()?.removeEventListener('currententrychange', read);
  });
  return { search, read };
}
