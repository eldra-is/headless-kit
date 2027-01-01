import type { Component } from 'vue';

const modules = (
  import.meta as unknown as {
    glob: (path: string, options: object) => Record<string, Component>;
  }
).glob('../../blocks/*/Block.vue', { eager: true, import: 'default' });

/** Every block of this theme by its `apiId`, for the sample pages in stories and tests. */
export const pageBlockComponents: Record<string, Component> = Object.fromEntries(
  Object.entries(modules).map(([path, component]) => [path.split('/').at(-2)!, component])
);
