import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { layoutNodeClass } from '@eldrajs/theme-core';
import { describe, expect, it } from 'vitest';
import { EldraLayout } from '../EldraLayout';

const id = (digit: number) => `${String(digit).repeat(8)}-1111-4111-8111-111111111111`;
const cta = (digit: number, label: string) => ({
  id: id(digit),
  schemaApiId: 'cta',
  data: { label },
});
const hero = (digit: number, heading: string) => ({
  id: id(digit),
  schemaApiId: 'hero',
  data: { heading },
});

const block = (digit: number) => ({ id: `Node${digit}`, type: 'block', entryId: id(digit) });
const box = (name: string, ...children: unknown[]) => ({
  id: name,
  type: 'flex',
  layout: { direction: { normal: 'column' } },
  children,
});
const page = (children: unknown[], layout: Record<string, unknown> = {}) => ({
  version: 1,
  root: {
    id: 'Root',
    type: 'flex',
    layout: { direction: { normal: 'column' }, ...layout },
    children,
  },
});

/** `cta` stands for the header and the footer, `hero` for the content. */
const landmarks = { main: 'main', header: ['cta'], footer: ['cta'] };
const blocks = [cta(1, 'Menu'), hero(2, 'Welcome'), hero(3, 'About'), cta(4, 'Footer')];

async function render(layout: unknown, props: Record<string, unknown> = { landmarks }) {
  const wrapper = mount(EldraLayout, { props: { layout, blocks, ...props } });
  await flushPromises();
  return wrapper;
}

const nodeIds = (root: ParentNode) =>
  [...root.querySelectorAll('[data-eldra-layout-node]')].map((element) =>
    element.getAttribute('data-eldra-layout-node')
  );
const css = (wrapper: VueWrapper) =>
  wrapper.element.querySelector('[data-eldra-layout-styles]')!.textContent!;

describe('EldraLayout landmarks', () => {
  it('draws the header before <main> and the footer after it, inside the page’s own root', async () => {
    const wrapper = await render(
      page([box('Header', block(1)), block(2), block(3), box('Footer', block(4))])
    );

    const root = wrapper.get('[data-eldra-layout-node="Root"]').element;
    expect([...root.children].map((child) => child.id || nodeId(child))).toEqual([
      'Header',
      'main',
      'Footer',
    ]);
    expect(nodeIds(wrapper.get('main#main').element)).toEqual(['Node2', 'Node3']);
    expect(nodeIds(root)).toEqual(['Header', 'Node1', 'Node2', 'Node3', 'Footer', 'Node4']);
  });

  it('lays <main> out as the root lays out its own children', async () => {
    const wrapper = await render(
      page([block(1), block(2), block(3)], {
        gap: { normal: '2rem', mobile: '1rem' },
        align: { normal: 'center' },
      })
    );
    const name = wrapper.get('main').classes()[0]!;
    const rules = [...css(wrapper).matchAll(new RegExp(`\\.${name}\\{([^}]*)\\}`, 'g'))].map(
      (match) => match[1]!
    );
    expect(rules).toHaveLength(4);
    for (const rule of rules.slice(0, 3)) {
      expect(rule).toContain('display:flex;flex-direction:column;');
      expect(rule).toContain('align-items:center;');
    }
    expect(rules[0]).toContain('gap:2rem;');
    expect(rules[2]).toContain('gap:1rem;');
    expect(rules[3]).toBe('container-type:normal;align-self:stretch;');
    expect(name).not.toBe(layoutNodeClass('Root'));
  });

  it.each([
    ['a row', { direction: { normal: 'column', tablet: 'row' } }],
    ['room shared out', { justify: { normal: 'space-between' } }],
  ])('keeps the whole page in <main> when its root is %s', async (_, layout) => {
    const wrapper = await render(page([block(1), block(2), block(4)], layout));
    const main = wrapper.get('main#main').element;
    expect(main.className).toBe('');
    expect(nodeIds(main)).toEqual(['Root', 'Node1', 'Node2', 'Node4']);
  });

  it('takes only what starts and ends the page, and only when nothing else is in it', async () => {
    const mixed = await render(page([box('Top', block(1), block(2)), block(3), block(4)]));
    expect(nodeIds(mixed.get('main').element)).toEqual(['Top', 'Node1', 'Node2', 'Node3']);

    const middle = await render(page([block(2), block(1), block(3)]));
    expect(nodeIds(middle.get('main').element)).toEqual(['Root', 'Node2', 'Node1', 'Node3']);
  });

  it('draws <main> around a layout it cannot draw', async () => {
    const wrapper = await render({ version: 9 });
    expect(wrapper.get('main#main').find('[data-eldra-invalid-layout]').exists()).toBe(true);
  });

  it('draws no <main>, and nothing else anew, for a theme that does not ask', async () => {
    const layout = page([box('Header', block(1)), block(2), block(4)]);
    const wrapper = await render(layout, {});
    expect(wrapper.element.querySelector('main')).toBeNull();
    expect(nodeIds(wrapper.element)).toEqual(['Root', 'Header', 'Node1', 'Node2', 'Node4']);
    const asked = await render(layout);
    expect(css(asked).startsWith(css(wrapper))).toBe(true);
  });
});

function nodeId(element: Element): string | null {
  return element.getAttribute('data-eldra-layout-node');
}
