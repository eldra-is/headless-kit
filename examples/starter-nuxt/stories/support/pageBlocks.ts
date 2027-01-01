import { h, type VNode } from 'vue';
import { partitionPageBlocks } from '../../app/utils/pageStructure';

import { pageBlockComponents } from './blockComponents';

export interface PageFixtureBlock {
  apiId: string;
  id: string;
  data: Record<string, unknown>;
}

export interface PageFixture {
  /** The sample page's own template name. A fixture that seeds a static page
   * carries `page` instead — see `app/templates.ts`. */
  template?: string;
  page?: { slug: string };
  title: string;
  /** When it was published, on a sample page that lists of pages show in stories and tests. */
  publishedAt?: string;
  blocks: PageFixtureBlock[];
}

/**
 * Renders a fixture's block list into the same three landmark regions `app/pages/[...slug].vue`
 * renders it into — leading structure blocks (`announcement-bar`, `navigation`) before
 * `<main id="main">`, a trailing `footer` after it, everything else inside. The partition rule
 * itself lives in `app/utils/pageStructure.ts`, shared with the route so there is one definition
 * of the page's shape; this function is the *rendering* half, shared by `test/support/mountPage.ts`
 * and the four `stories/pages/*.stories.ts` so a page spec, a page story and a real page all agree
 * on where the `banner` / `main` / `contentinfo` landmarks are.
 *
 * `context` names the caller in the error thrown for an unregistered apiId (e.g. `'mountPage'`,
 * `'Pages/Home story'`).
 */
export function renderPageFixtureRegions(fixture: PageFixture, context: string): VNode[] {
  const render = (block: PageFixtureBlock): VNode => {
    const component = pageBlockComponents[block.apiId];
    if (component === undefined) {
      throw new Error(
        `${context}: no Block.vue registered for apiId "${block.apiId}" — add an import and a ` +
          'map entry to stories/support/blockComponents.ts.'
      );
    }
    return h(component, { key: block.id, entry: { id: block.id, data: block.data } });
  };

  const { header, main, footer } = partitionPageBlocks(fixture.blocks, (block) => block.apiId);
  return [
    ...header.map(render),
    h('main', { id: 'main' }, main.map(render)),
    ...footer.map(render),
  ];
}
