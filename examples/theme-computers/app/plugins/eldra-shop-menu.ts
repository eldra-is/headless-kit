import { defineNuxtPlugin } from 'nuxt/app';
import { shallowRef } from 'vue';
import { SHOP_MENU_KEY } from '../composables/useShopMenu';

/** One menu for each page that is drawn, so that no page shows what another has read. */
export default defineNuxtPlugin({
  name: 'eldra-shop-menu',
  setup(nuxtApp) {
    nuxtApp.vueApp.provide(SHOP_MENU_KEY, shallowRef([]));
  },
});
