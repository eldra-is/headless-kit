import '../../app/assets/main.css';
import { createStaticPublishedPages, PUBLISHED_PAGES_KEY } from '@eldrajs/theme-vue';
import { createApp, type Plugin } from 'vue';
import Block from '../../blocks/rooms/Block.vue';
import { mountOptions } from './mountBlock';
import { room } from './mountHotel';

/** What `../roomsKeyboard.browser.spec.ts` opens. */
const { props, global } = mountOptions({ entry: { id: 'rooms', data: { heading: 'Rooms' } } });
global.provide[PUBLISHED_PAGES_KEY] = createStaticPublishedPages([
  room('small', 'Small', 1),
  room('large', 'Large', 2),
  room('suite', 'Suite', 3),
]);
const app = createApp(Block, props);
for (const plugin of global.plugins) app.use(plugin as Plugin);
for (const key of Object.getOwnPropertySymbols(global.provide))
  app.provide(key, global.provide[key]);
app.component('NuxtLink', global.components.NuxtLink as never);
app.mount('#app');
