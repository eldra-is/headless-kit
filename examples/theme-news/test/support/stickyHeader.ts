import '../../app/assets/main.css';
import { createApp, defineComponent, h, ref, Suspense, type Plugin } from 'vue';
import Block from '../../blocks/navigation/Block.vue';
import mock from '../../blocks/navigation/mock.json';
import { mountOptions } from './mountBlock';

const previews = import.meta.glob<Record<string, unknown>>('../../blocks/navigation/preview.json', {
  eager: true,
  import: 'default',
});

/** What `../stickyHeader.browser.spec.ts` opens: the theme's header, and a page of links under it.
 *  The event `next-page` changes the page without a reload, and `?data=` is other settings of the header. */
const settings = JSON.parse(new URLSearchParams(location.search).get('data') ?? '{}');
const { props, global } = mountOptions({
  entry: { id: 'header', data: { ...mock, ...Object.values(previews)[0], ...settings } },
});
const LINKS = 80;
/** Read late, as a page of the site is: the next one is set up while the one before it still stands. */
const PageOfLinks = defineComponent({
  async setup() {
    await Promise.resolve();
    return () => [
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
    ];
  },
});
const shown = ref(0);
const app = createApp(() =>
  h(Suspense, null, { default: () => h(PageOfLinks, { key: shown.value }) })
);
addEventListener('next-page', () => {
  scrollTo(0, 0);
  shown.value += 1;
});
for (const plugin of global.plugins) app.use(plugin as Plugin);
for (const key of Object.getOwnPropertySymbols(global.provide)) {
  app.provide(key, global.provide[key]);
}
app.component('NuxtLink', global.components.NuxtLink as never);
app.mount('#app');
