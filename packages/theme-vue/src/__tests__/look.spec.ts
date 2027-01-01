import { setEldraLook } from '@eldrajs/theme-core';
import { mount } from '@vue/test-utils';
import { defineComponent, h, nextTick } from 'vue';
import { afterEach, describe, expect, it } from 'vitest';
import { createEldraLookState, ELDRA_KEY, type EldraContext } from '../context';
import { useEldraLook } from '../useEldraLook';

const Block = defineComponent({
  setup() {
    const look = useEldraLook();
    return () => h('p', String(look.value));
  },
});
const mountWith = (context?: Partial<EldraContext>) =>
  mount(Block, context && { global: { provide: { [ELDRA_KEY as symbol]: context } } });

afterEach(() => document.documentElement.removeAttribute('data-eldra-look'));

describe('useEldraLook', () => {
  it('answers the look, and the next one when a preview changes it', async () => {
    const look = createEldraLookState('bold', ['bold', 'calm']);
    const block = mountWith({ look });
    expect(block.text()).toBe('bold');
    expect(setEldraLook(look, 'calm')).toBe(true);
    await nextTick();
    expect(block.text()).toBe('calm');
    expect(document.documentElement.dataset.eldraLook).toBe('calm');
  });

  it('answers null in a theme without looks, in an older context and outside a theme', () => {
    expect(mountWith({ look: createEldraLookState() }).text()).toBe('null');
    expect(mountWith({}).text()).toBe('null');
    expect(mountWith().text()).toBe('null');
  });
});
