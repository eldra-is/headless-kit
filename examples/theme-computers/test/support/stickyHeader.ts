import '../../app/assets/main.css';
import { createApp, h, type Plugin } from 'vue';
import Block from '../../blocks/navigation/Block.vue';
import mock from '../../blocks/navigation/mock.json';
import preview from '../../blocks/navigation/preview.json';
import { mountOptions } from './mountBlock';

/** What `../stickyHeader.browser.spec.ts` opens: the theme's header, and a page of links under it. */
const { props, global } = mountOptions({
  entry: { id: 'header', data: { ...mock, ...preview } },
});
const LINKS = 80;
const app = createApp(() => [
  h(Block, props as never),
  h(
    'main',
    { id: 'main' },
    Array.from({ length: LINKS }, (_, at) =>
      h('p', { key: at, style: 'margin: 0; padding: 4px 16px' }, [
        h('a', { href: `#to-${at}`, id: `link-${at}` }, `Link ${at}`),
      ])
    )
  ),
]);
for (const plugin of global.plugins) app.use(plugin as Plugin);
for (const key of Object.getOwnPropertySymbols(global.provide)) {
  app.provide(key, global.provide[key]);
}
app.component('NuxtLink', global.components.NuxtLink as never);
app.mount('#app');
