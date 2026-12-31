// @vitest-environment jsdom
//
// `EldraIcon` (app/components/EldraIcon.vue) is the theme's name→component
// bridge to `@eldrajs/ui`'s `Icon`: it resolves a Tabler icon *name* to markup
// through `useEldraIcon`, which reads `app/icons.ts` — the icons the theme
// bundles at build time — so a plain `mount()` needs no server and no stub, and
// the assertions below run against the genuine SVG a real page renders.
import { flushPromises, mount } from '@vue/test-utils';
import { axe } from './support/axe';
import { createSSRApp } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { describe, expect, it, vi } from 'vitest';
import EldraIcon from '../app/components/EldraIcon.vue';
import { THEME_ICONS } from '../app/icons';

describe('EldraIcon', () => {
  it('renders the Tabler outline paths with currentColor for a known icon', async () => {
    const wrapper = mount(EldraIcon, { props: { name: 'lock' } });
    await flushPromises();
    const svg = wrapper.find('svg');
    expect(svg.exists()).toBe(true);
    expect(svg.attributes('stroke')).toBe('currentColor');
    expect(svg.element.querySelector('path')).not.toBeNull();
  });

  // The primitive owns size, stroke weight and the decorative ARIA state —
  // that is the whole reason the name goes through `Icon` instead of being
  // inlined here (see the component's own doc comment).
  it("lets @eldrajs/ui's Icon own the size, stroke and ARIA state", async () => {
    const wrapper = mount(EldraIcon, { props: { name: 'lock' } });
    await flushPromises();
    const svg = wrapper.find('svg');
    expect(svg.classes()).toContain('eldra:size-8');
    expect(svg.attributes('stroke-width')).toBe('1.75');
    expect(svg.attributes('aria-hidden')).toBe('true');
  });

  it('names the icon when it carries meaning of its own', async () => {
    const wrapper = mount(EldraIcon, {
      props: { name: 'lock', label: 'Fast delivery' },
    });
    await flushPromises();
    const svg = wrapper.find('svg');
    expect(svg.attributes('role')).toBe('img');
    expect(svg.attributes('aria-label')).toBe('Fast delivery');
    expect(svg.attributes('aria-hidden')).toBeUndefined();
  });

  // Studio's picker offers every Tabler icon, not only the ones `app/icons.ts` bundles.
  it('draws an icon the theme does not bundle, at the same size and with the same ARIA state', async () => {
    expect('parking' in THEME_ICONS).toBe(false);
    const wrapper = mount(EldraIcon, { props: { name: 'parking', size: 'lg', label: 'Parking' } });
    await vi.waitFor(() => expect(wrapper.find('svg path').exists()).toBe(true));
    const svg = wrapper.get('svg');
    expect(svg.classes()).toContain('eldra:size-6');
    expect(svg.attributes('stroke')).toBe('currentColor');
    expect(svg.attributes('stroke-width')).toBe('1.75');
    expect(svg.attributes('aria-label')).toBe('Parking');
  });

  it('is in the server-rendered HTML for an icon the theme does not bundle', async () => {
    const html = await renderToString(createSSRApp(EldraIcon, { name: 'parking' }));
    expect(html).toContain('<path');
  });

  it('renders nothing without a name', () => {
    expect(
      mount(EldraIcon, { props: { name: undefined } })
        .find('svg')
        .exists()
    ).toBe(false);
    expect(
      mount(EldraIcon, { props: { name: ' ' } })
        .find('svg')
        .exists()
    ).toBe(false);
  });

  it('says so in the console for a name Tabler does not have', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const wrapper = mount(EldraIcon, { props: { name: 'does-not-exist-xyz' } });
    await vi.waitFor(() => expect(warn).toHaveBeenCalled());
    expect(warn.mock.calls[0]![0]).toContain('no Tabler icon is named');
    expect(wrapper.find('path').exists()).toBe(false);
    warn.mockRestore();
  });

  it('has no axe violations', async () => {
    const wrapper = mount(EldraIcon, { props: { name: 'lock' } });
    await flushPromises();
    expect(await axe(wrapper.element)).toHaveNoViolations();
  });
});
