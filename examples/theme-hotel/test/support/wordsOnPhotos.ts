import '../../app/assets/main.css';
import { createApp, h, type Plugin } from 'vue';
import Navigation from '../../blocks/navigation/Block.vue';
import navigationData from '../../blocks/navigation/preview.json';
import Opening from '../../blocks/opening/Block.vue';
import openingData from '../../blocks/opening/preview.json';
import { showLook } from './looks';
import { mountOptions } from './mountBlock';

/** What `../wordsOnPhotos.browser.spec.ts` opens: the header over the opening photo.
 *  `?look=` is the look, `?plain` a page that opens without a photo, and
 *  `?button=` where the opening's button goes, which is where the header's goes without it. */
const asked = new URLSearchParams(location.search);
const look = asked.get('look') ?? 'bold';
showLook(look);
const { global } = mountOptions({ entry: { id: 'page', data: {} } }, { look });
const button = {
  button: { kind: 'url', url: asked.get('button') ?? '/spyrja' },
  buttonLabel: 'Ask',
};
const app = createApp(() => [
  h(Navigation, { entry: { id: 'header', data: { ...navigationData, ctaLabel: 'Ask' } } } as never),
  h('main', { id: 'main' }, [
    asked.has('plain')
      ? h('p', 'A page of words')
      : h(Opening, { entry: { id: 'opening', data: { ...openingData, ...button } } } as never),
    h('div', { style: 'height: 1500px' }),
  ]),
]);
for (const plugin of global.plugins) app.use(plugin as Plugin);
for (const key of Object.getOwnPropertySymbols(global.provide)) {
  app.provide(key, global.provide[key]);
}
app.component('NuxtLink', global.components.NuxtLink as never);
app.mount('#app');
