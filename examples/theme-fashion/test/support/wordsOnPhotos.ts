import '../../app/assets/main.css';
import { createApp, h, type Plugin } from 'vue';
import Navigation from '../../blocks/navigation/Block.vue';
import navigationData from '../../blocks/navigation/preview.json';
import Hero from '../../blocks/hero/Block.vue';
import heroData from '../../blocks/hero/preview.json';
import PictureTiles from '../../blocks/picture-tiles/Block.vue';
import pictureTilesData from '../../blocks/picture-tiles/preview.json';
import CollectionGrid from '../../blocks/collection-grid/Block.vue';
import collectionGridData from '../../blocks/collection-grid/preview.json';
import ShopBanner from '../../blocks/shop-banner/Block.vue';
import shopBannerData from '../../blocks/shop-banner/preview.json';
import { showLook } from './looks';
import { mountOptions } from './mountBlock';

/** What `../wordsOnPhotos.browser.spec.ts` opens: the blocks with words on a photo.
 *  `?look=` is the look, `?plain` a page that opens without a photo, and
 *  `?bare` one whose opening has no photo yet. */
const asked = new URLSearchParams(location.search);
const look = asked.get('look') ?? 'bold';
showLook(look);
/** `?colours=`: the merchant's own, by token. */
for (const [token, value] of Object.entries(
  JSON.parse(asked.get('colours') ?? '{}') as Record<string, string>
)) {
  document.documentElement.style.setProperty(`--color-${token}`, value);
  document.documentElement.style.setProperty(`--eldra-color-${token}`, value);
}
/** `?header=`: other settings of the header. */
const header = JSON.parse(asked.get('header') ?? '{}') as Record<string, unknown>;
/** `?mixed`: the last department is a plain link beside the menus. */
const menuItems = navigationData.menuItems.map((item, at, all) =>
  asked.has('mixed') && at === all.length - 1 ? { ...item, links: [], pictures: [] } : item
);
const { global } = mountOptions({ entry: { id: 'page', data: {} } }, { look });
const app = createApp(() => [
  h(Navigation, {
    entry: { id: 'header', data: { ...navigationData, menuItems, ...header } },
  } as never),
  h('main', { id: 'main' }, [
    asked.has('plain')
      ? h('p', 'A page of words')
      : h(Hero, {
          entry: {
            id: 'hero',
            data: asked.has('bare') ? { ...heroData, image: undefined } : heroData,
          },
        } as never),
    h(PictureTiles, { entry: { id: 'picture-tiles', data: pictureTilesData } } as never),
    h(CollectionGrid, { entry: { id: 'collection-grid', data: collectionGridData } } as never),
    h(ShopBanner, { entry: { id: 'shop-banner', data: shopBannerData } } as never),
    h('div', { style: 'height: 1500px' }),
  ]),
]);
for (const plugin of global.plugins) app.use(plugin as Plugin);
for (const key of Object.getOwnPropertySymbols(global.provide)) {
  app.provide(key, global.provide[key]);
}
app.component('NuxtLink', global.components.NuxtLink as never);
app.mount('#app');
