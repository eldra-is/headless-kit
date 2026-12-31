import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises } from '@vue/test-utils';
import { axe } from '../../../test/axe';
import { stubReducedMotion } from '../../../test/motion';
import { mountWith } from '../../../test/mount';
import Expand from '../Expand.vue';

// happy-dom has no layout: heights are stubbed, and no frame is ever drawn.
const NATURAL_HEIGHT = 120;
const TOKENS = '--eldra-duration-base: 200ms; --eldra-ease-out: ease-out; --eldra-ease-in: ease-in';

interface Played {
  keyframes: unknown;
  options: unknown;
  finish: () => void;
  cancel: ReturnType<typeof vi.fn>;
}

let played: Played[];

beforeEach(() => {
  played = [];
  vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(NATURAL_HEIGHT);
  vi.spyOn(Element.prototype, 'animate').mockImplementation((keyframes, options) => {
    let finish!: () => void;
    let abort!: () => void;
    const finished = new Promise<void>((resolve, reject) => {
      finish = resolve;
      abort = () => reject(new DOMException('cancelled', 'AbortError'));
    });
    const cancel = vi.fn(() => abort());
    played.push({ keyframes, options, finish, cancel });
    return { finished, cancel } as unknown as Animation;
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

function mountExpand(directive: 'v-if' | 'v-show', open: boolean) {
  const wrapper = mountWith(
    {
      components: { Expand },
      props: { open: Boolean },
      template: `<Expand><div ${directive}="open" data-testid="child" style="${TOKENS}">Body</div></Expand>`,
    },
    // Test Utils replaces Transition with a stub that never calls the hooks.
    { props: { open }, global: { stubs: { transition: false } } }
  );
  const find = () => wrapper.find<HTMLElement>('[data-testid="child"]');
  return {
    wrapper,
    exists: () => find().exists(),
    child: () => find().element,
    toggle: (next: boolean) => wrapper.setProps({ open: next } as never),
  };
}

describe('Expand', () => {
  it('wraps the child in a root with no box of its own', () => {
    const { wrapper } = mountExpand('v-if', true);
    const root = wrapper.get('[data-part="root"]');
    expect(root.classes()).toEqual(['eldra:contents']);
    expect(root.attributes('data-eldra-ui')).toBe('');
    expect(root.text()).toBe('Body');
  });

  it('does not animate a child that is already shown at mount', () => {
    mountExpand('v-show', true);
    expect(played).toHaveLength(0);
  });

  it('opens a v-if child from 0 to its natural height, then clears the inline overflow', async () => {
    const { exists, child, toggle } = mountExpand('v-if', false);
    expect(exists()).toBe(false);

    await toggle(true);
    expect(played).toHaveLength(1);
    expect(played[0]).toMatchObject({
      keyframes: [{ height: '0px' }, { height: `${NATURAL_HEIGHT}px` }],
      options: { duration: 200, easing: 'ease-out' },
    });
    expect(child().style.overflow).toBe('hidden');

    played[0]!.finish();
    await flushPromises();
    expect(child().style.overflow).toBe('');
    expect(child().style.height).toBe('');
  });

  it('keeps a v-if child until it has closed, then removes it', async () => {
    const { exists, toggle } = mountExpand('v-if', true);
    await toggle(false);
    expect(played[0]).toMatchObject({
      keyframes: [{ height: `${NATURAL_HEIGHT}px` }, { height: '0px' }],
      options: { duration: 200, easing: 'ease-in' },
    });
    expect(exists()).toBe(true);

    played[0]!.finish();
    await flushPromises();
    expect(exists()).toBe(false);
  });

  it('hides a v-show child only once it has closed, and leaves no inline overflow', async () => {
    const { child, toggle } = mountExpand('v-show', true);
    await toggle(false);
    expect(child().style.display).toBe('');

    played[0]!.finish();
    await flushPromises();
    expect(child().style.display).toBe('none');
    expect(child().style.overflow).toBe('');
  });

  it('reverses a v-show child from its current height when toggled back mid-close', async () => {
    const { child, toggle } = mountExpand('v-show', true);
    await toggle(false);
    vi.spyOn(child(), 'getBoundingClientRect').mockReturnValue({ height: 45 } as DOMRect);

    await toggle(true);
    expect(played[0]!.cancel).toHaveBeenCalledOnce();
    expect(played[1]).toMatchObject({
      keyframes: [{ height: '45px' }, { height: `${NATURAL_HEIGHT}px` }],
    });

    played[1]!.finish();
    await flushPromises();
    expect(child().style.display).toBe('');
    expect(child().style.overflow).toBe('');
  });

  it.each(['v-if', 'v-show'] as const)(
    'shows and hides a %s child at once under reduced motion',
    async (directive) => {
      stubReducedMotion();
      const { exists, child, toggle } = mountExpand(directive, false);

      await toggle(true);
      await flushPromises();
      expect(child().style.display).toBe('');
      expect(child().style.overflow).toBe('');

      await toggle(false);
      await flushPromises();
      expect(directive === 'v-if' ? !exists() : child().style.display === 'none').toBe(true);
      expect(played).toHaveLength(0);
    }
  );

  it('has no accessibility violations', async () => {
    const { wrapper } = mountExpand('v-if', true);
    expect(await axe(wrapper.element)).toHaveNoViolations();
  });
});
