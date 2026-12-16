import { defineNuxtPlugin } from 'nuxt/app';
import { cancelIfReloading, isChunkError, shouldReload } from '../utils/chunkReload';

const KEY = 'eldra:chunk-reload-at';

// A deploy renames every `_nuxt` chunk, so a tab or cached page from the old build asks for files that are gone and its lazy blocks never render.
export default defineNuxtPlugin((nuxtApp) => {
  function reloadOnce(): boolean {
    let last: number | null = null;
    try {
      const stored = window.sessionStorage.getItem(KEY);
      last = stored === null ? null : Number(stored);
      if (!shouldReload(Date.now(), last)) return false;
      window.sessionStorage.setItem(KEY, String(Date.now()));
    } catch {
      return false;
    }
    window.location.reload();
    return true;
  }

  window.addEventListener('vite:preloadError', (event) => cancelIfReloading(event, reloadOnce));
  nuxtApp.hook('app:chunkError', () => void reloadOnce());
  nuxtApp.hook('vue:error', (error) => {
    if (isChunkError(error)) reloadOnce();
  });
});
