import '../../app/assets/main.css';
import { createApp, h, type Plugin } from 'vue';
import Hero from '../../blocks/hero/Block.vue';
import Navigation from '../../blocks/navigation/Block.vue';
import preview from '../../blocks/navigation/preview.json';
import { mountOptions } from './mountBlock';

/** What `../headerOnPicture.browser.spec.ts` opens: the header on a photo that is white all over, or
 *  over a page that opens without one (`?plain`). */
const photo = {
  url: '/test/support/white.svg',
  contentType: 'image/svg+xml',
  width: 1600,
  height: 1200,
};
const plain = location.search === '?plain';
const { global } = mountOptions({ entry: { id: 'page', data: {} } });
const app = createApp(() => [
  h(Navigation, { entry: { id: 'header', data: preview } } as never),
  h('main', { id: 'main' }, [
    plain
      ? h('p', 'A page of words')
      : h(Hero, { entry: { id: 'hero', data: { heading: 'Winter', image: photo } } } as never),
    h('div', { style: 'height: 2000px' }),
  ]),
]);
for (const plugin of global.plugins) app.use(plugin as Plugin);
for (const key of Object.getOwnPropertySymbols(global.provide)) {
  app.provide(key, global.provide[key]);
}
app.component('NuxtLink', global.components.NuxtLink as never);
app.mount('#app');
