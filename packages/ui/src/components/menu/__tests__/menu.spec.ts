import { DOMWrapper, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSSRApp, defineComponent, h, nextTick, type Component } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { axe } from '../../../test/axe';
import { mountWith } from '../../../test/mount';
import { panelOf } from '../../../test/popover';
import { provideEldraScope } from '../../../composables/useEldraScope';
import Button from '../../button/Button.vue';
import Popover from '../../popover/Popover.vue';
import Menu from '../Menu.vue';
import MenuItem from '../MenuItem.vue';
import type { MenuItemProps, MenuProps } from '../types';

const Icon = defineComponent({ render: () => h('svg') });

const ITEMS: MenuItemProps[] = [
  { label: 'Rename', icon: Icon },
  { label: 'Archive', disabled: true },
  { label: 'Delete', tone: 'danger' },
];

const MODIFIERS = ['altKey', 'ctrlKey', 'metaKey'];

const mounted: VueWrapper[] = [];

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  document.body.innerHTML = '';
});

async function flush(): Promise<void> {
  for (let index = 0; index < 4; index += 1) {
    await nextTick();
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

function slotsFor(items: MenuItemProps[], onSelect: (label: string) => void) {
  return {
    trigger: ({ attrs }: { attrs: Record<string, unknown> }) =>
      h(Button as Component, attrs, () => 'Actions'),
    default: () =>
      items.map((item) => h(MenuItem, { ...item, onSelect: () => onSelect(item.label) })),
  };
}

function mountMenu(
  props: MenuProps & { class?: string } = {},
  { items = ITEMS, onSelect = vi.fn() } = {}
) {
  const wrapper = mountWith(Menu, { props, slots: slotsFor(items, onSelect) as never });
  mounted.push(wrapper as unknown as VueWrapper);
  const trigger = wrapper.find('[data-part="trigger"]') as DOMWrapper<HTMLButtonElement>;
  const panel = () => panelOf(trigger.element);
  const item = (label: string) =>
    panel()
      .findAll<HTMLButtonElement>('[role="menuitem"]')
      .find((candidate) => candidate.text() === label)!;
  return { wrapper, trigger, panel, item, onSelect };
}

async function press(trigger: DOMWrapper<Element>): Promise<void> {
  await trigger.trigger('pointerdown');
  await trigger.trigger('click', { detail: 1 });
  await flush();
}

/** The active element's own key press, as the browser sends it. */
async function key(name: string, init: KeyboardEventInit = {}): Promise<KeyboardEvent> {
  const event = new KeyboardEvent('keydown', {
    key: name,
    bubbles: true,
    cancelable: true,
    ...init,
  });
  document.activeElement!.dispatchEvent(event);
  await flush();
  return event;
}

const focused = () => document.activeElement?.textContent?.trim();

async function openMenu(...args: Parameters<typeof mountMenu>) {
  const menu = mountMenu(...args);
  await press(menu.trigger);
  return menu;
}

describe('Menu', () => {
  it('is closed by default, with the menu button attributes on the trigger', () => {
    const { trigger, panel } = mountMenu();
    expect(panel().exists()).toBe(false);
    expect(trigger.attributes('aria-haspopup')).toBe('menu');
    expect(trigger.attributes('aria-expanded')).toBe('false');
  });

  it('opens on a click, on the first item', async () => {
    const { trigger, panel } = await openMenu();
    expect(panel().attributes('role')).toBe('menu');
    expect(trigger.attributes('aria-expanded')).toBe('true');
    expect(trigger.attributes('aria-controls')).toBe(panel().attributes('id'));
    expect(focused()).toBe('Rename');
  });

  it.each(['Enter', ' '])('opens on the first item with %j', async (name) => {
    const { trigger, panel } = mountMenu();
    trigger.element.focus();
    await key(name);
    // The click a browser sends for the key.
    await trigger.trigger('click', { detail: 0 });
    await flush();
    expect(panel().exists()).toBe(true);
    expect(focused()).toBe('Rename');
  });

  it('does not reopen from the Enter still held after selecting an item', async () => {
    const { trigger } = mountMenu();
    trigger.element.focus();
    expect((await key('Enter', { repeat: true })).defaultPrevented).toBe(true);
    expect((await key('Enter')).defaultPrevented).toBe(false);
  });

  it('does not select an item with the Enter still held from opening', async () => {
    const { panel, onSelect } = await openMenu();
    const event = await key('Enter', { repeat: true });
    expect(event.defaultPrevented).toBe(true);
    expect((await key('Enter')).defaultPrevented).toBe(false);
    expect(onSelect).not.toHaveBeenCalled();
    expect(panel().exists()).toBe(true);
  });

  it.each([
    ['ArrowDown', 'Rename'],
    ['ArrowUp', 'Delete'],
  ])('opens with %s on %s', async (name, label) => {
    const { trigger, panel } = mountMenu();
    trigger.element.focus();
    const event = await key(name);
    expect(event.defaultPrevented).toBe(true);
    expect(panel().exists()).toBe(true);
    expect(focused()).toBe(label);
  });

  it.each([
    ['aria-disabled', 'true'],
    ['disabled', ''],
  ])('does not open from the keyboard on a trigger with %s', async (attribute, value) => {
    const { trigger, panel } = mountMenu();
    trigger.element.setAttribute(attribute, value);
    for (const name of ['ArrowDown', 'ArrowUp']) {
      const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true });
      trigger.element.dispatchEvent(event);
      await flush();
      expect(event.defaultPrevented).toBe(false);
      expect(panel().exists()).toBe(false);
    }
  });

  it('leaves an arrow with a modifier on the trigger to the browser', async () => {
    const { trigger, panel } = mountMenu();
    trigger.element.focus();
    for (const modifier of MODIFIERS) {
      const event = await key('ArrowDown', { [modifier]: true });
      expect(event.defaultPrevented).toBe(false);
      expect(panel().exists()).toBe(false);
    }
  });

  it('gives the trigger slot whether the menu is open', async () => {
    const trigger = vi.fn(({ attrs }: { open: boolean; attrs: Record<string, unknown> }) =>
      h('button', attrs, 'Actions')
    );
    const wrapper = mountWith(Menu, { slots: { trigger } as never });
    mounted.push(wrapper as unknown as VueWrapper);
    expect(trigger.mock.lastCall![0].open).toBe(false);
    await press(wrapper.find('button'));
    expect(trigger.mock.lastCall![0].open).toBe(true);
  });

  it('closes on a second click on the trigger', async () => {
    const { trigger, panel } = await openMenu();
    await press(trigger);
    expect(panel().exists()).toBe(false);
    expect(document.activeElement).toBe(trigger.element);
  });

  it('closes on a press outside', async () => {
    const { panel } = await openMenu();
    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    await flush();
    expect(panel().exists()).toBe(false);
  });

  it('moves with the arrows, through a disabled item, and wraps at both ends', async () => {
    await openMenu();
    const walked: Array<string | undefined> = [];
    for (const name of ['ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowUp', 'ArrowUp']) {
      const event = await key(name);
      expect(event.defaultPrevented).toBe(true);
      walked.push(focused());
    }
    expect(walked).toEqual(['Archive', 'Delete', 'Rename', 'Delete', 'Archive']);
  });

  it('jumps with Home and End', async () => {
    await openMenu();
    await key('End');
    expect(focused()).toBe('Delete');
    await key('Home');
    expect(focused()).toBe('Rename');
  });

  it.each([
    ['ArrowDown', 'Rename'],
    ['End', 'Delete'],
  ])('still hears %s after a press on its own padding', async (name, label) => {
    const { panel } = await openMenu();
    // happy-dom focuses any element; a browser needs the tabindex.
    expect(panel().attributes('tabindex')).toBe('-1');
    (panel().element as HTMLElement).focus();
    await key(name);
    expect(focused()).toBe(label);
  });

  it('scrolls a list taller than a Select panel', async () => {
    const { panel } = await openMenu();
    expect(panel().find('[data-part="list"]').classes()).toEqual(
      expect.arrayContaining(['eldra:eldra-select-panel-height', 'eldra:overflow-y-auto'])
    );
  });

  it('leaves an arrow with a modifier in the menu to the browser', async () => {
    await openMenu();
    for (const modifier of MODIFIERS) {
      const event = await key('ArrowDown', { [modifier]: true });
      expect(event.defaultPrevented).toBe(false);
      expect(focused()).toBe('Rename');
    }
  });

  it('closes on Escape and returns focus to the trigger', async () => {
    const { trigger, panel } = await openMenu();
    await key('Escape');
    expect(panel().exists()).toBe(false);
    expect(document.activeElement).toBe(trigger.element);
  });

  it('closes on Escape without closing the popover it sits in', async () => {
    const wrapper = mountWith(Popover, {
      slots: {
        trigger: ({ attrs }: { attrs: Record<string, unknown> }) => h('button', attrs, 'Outer'),
        default: () => h(Menu, null, slotsFor(ITEMS, vi.fn())),
      } as never,
    });
    mounted.push(wrapper as unknown as VueWrapper);
    const outer = wrapper.find('[data-part="trigger"]');
    await press(outer);
    const trigger = panelOf(outer.element).find('[data-part="trigger"]');
    await press(trigger);
    expect(focused()).toBe('Rename');

    const event = await key('Escape');
    expect(event.defaultPrevented).toBe(true);
    expect(panelOf(trigger.element).exists()).toBe(false);
    expect(panelOf(outer.element).exists()).toBe(true);
    expect(document.activeElement).toBe(trigger.element);

    await key('Escape');
    expect(panelOf(outer.element).exists()).toBe(false);
  });

  it.each([{}, { shiftKey: true }, { altKey: true }, { altKey: true, shiftKey: true }])(
    'closes on Tab with %o and lets the browser move on from the trigger',
    async (modifiers) => {
      const { trigger, panel } = await openMenu();
      const event = await key('Tab', modifiers);
      expect(event.defaultPrevented).toBe(false);
      expect(panel().exists()).toBe(false);
      expect(document.activeElement).toBe(trigger.element);
    }
  );

  it('selecting an item emits, closes the menu and returns focus to the trigger', async () => {
    const { trigger, panel, item, onSelect } = await openMenu();
    await item('Delete').trigger('click');
    await flush();
    expect(onSelect.mock.calls).toEqual([['Delete']]);
    expect(panel().exists()).toBe(false);
    expect(document.activeElement).toBe(trigger.element);
  });

  it('has focus back on the trigger before select, and leaves it where the handler puts it', async () => {
    const field = document.createElement('input');
    document.body.append(field);
    let before: Element | null = null;
    const onSelect = vi.fn(() => {
      before = document.activeElement;
      field.focus();
    });
    const { trigger, item } = await openMenu({}, { onSelect });
    await item('Rename').trigger('click');
    await flush();
    expect(before).toBe(trigger.element);
    expect(document.activeElement).toBe(field);
  });

  it('does not select a disabled item, and stays open', async () => {
    const { panel, item, onSelect } = await openMenu();
    expect(item('Archive').attributes('aria-disabled')).toBe('true');
    expect(item('Rename').attributes('aria-disabled')).toBeUndefined();
    await item('Archive').trigger('click');
    await flush();
    expect(onSelect).not.toHaveBeenCalled();
    expect(panel().exists()).toBe(true);
  });

  it('keeps every item out of the Tab sequence', async () => {
    const { panel } = await openMenu();
    const items = panel().findAll('[role="menuitem"]');
    expect(items.map((item) => item.attributes('tabindex'))).toEqual(['-1', '-1', '-1']);
  });

  it('opens with no items without throwing', async () => {
    const { trigger, panel } = mountMenu({}, { items: [] });
    trigger.element.focus();
    await key('ArrowUp');
    expect(panel().exists()).toBe(true);
  });

  it('is named by its trigger, or by ariaLabel', async () => {
    const named = await openMenu();
    expect(named.panel().attributes('aria-labelledby')).toBe(named.trigger.attributes('id'));
    const labelled = await openMenu({ ariaLabel: 'Order actions' });
    expect(labelled.panel().attributes('aria-label')).toBe('Order actions');
    expect(labelled.panel().attributes('aria-labelledby')).toBeUndefined();
  });

  it('follows and reports v-model', async () => {
    const { wrapper, panel, item } = mountMenu({ modelValue: false });
    await wrapper.setProps({ modelValue: true } as never);
    await flush();
    expect(panel().exists()).toBe(true);
    expect(focused()).toBe('Rename');
    await item('Rename').trigger('click');
    expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual([false]);
    await wrapper.setProps({ modelValue: false } as never);
    await flush();
    expect(panel().exists()).toBe(false);
  });

  it('returns focus to the trigger when the parent closes it', async () => {
    const { wrapper, trigger, panel } = mountMenu({ modelValue: true });
    await flush();
    expect(focused()).toBe('Rename');
    await wrapper.setProps({ modelValue: false } as never);
    await flush();
    expect(panel().exists()).toBe(false);
    expect(document.activeElement).toBe(trigger.element);
  });

  it('starts open, on the first item, when v-model is true at mount', async () => {
    const { panel } = mountMenu({ modelValue: true });
    await flush();
    expect(panel().exists()).toBe(true);
    expect(focused()).toBe('Rename');
  });

  it('opens at bottom-start, or where placement says', async () => {
    expect((await openMenu()).panel().attributes('data-placement')).toBe('bottom-start');
    const end = await openMenu({ placement: 'bottom-end' });
    expect(end.panel().attributes('data-placement')).toBe('bottom-end');
  });

  it('puts classes on their parts, and class on the panel', async () => {
    const { trigger, panel } = await openMenu({
      class: 'own',
      classes: { trigger: 't', panel: 'p', list: 'l' },
    });
    expect(trigger.classes()).toContain('t');
    expect(panel().classes()).toEqual(expect.arrayContaining(['own', 'p']));
    expect(panel().find('[data-part="list"]').classes()).toContain('l');
  });

  it('carries the theming scope onto the teleported parts', async () => {
    const Host = defineComponent({
      setup(_, { slots }) {
        provideEldraScope('studio');
        return () => h(Menu, null, slots);
      },
    });
    const wrapper = mountWith(Host, { slots: slotsFor(ITEMS, vi.fn()) as never });
    mounted.push(wrapper as unknown as VueWrapper);
    const trigger = wrapper.find('[data-part="trigger"]');
    await press(trigger);
    const panel = panelOf(trigger.element);
    for (const part of [panel, panel.find('[data-part="list"]'), panel.find('[role="menuitem"]')]) {
      expect(part.attributes('data-eldra-scope')).toBe('studio');
    }
  });

  it('has no accessibility violations, closed or open', async () => {
    const { trigger } = mountMenu();
    expect(await axe(document.body)).toHaveNoViolations();
    await press(trigger);
    expect(await axe(document.body)).toHaveNoViolations();
  });
});

describe('MenuItem', () => {
  const mountItem = (props: Partial<MenuItemProps> = {}) => {
    const wrapper = mountWith(MenuItem, { props: { label: 'Delete', ...props } });
    mounted.push(wrapper as unknown as VueWrapper);
    return wrapper;
  };

  it('never submits the form it sits in', () => {
    expect(mountItem().attributes('type')).toBe('button');
  });

  it('draws its icon as decoration only when it has one', () => {
    expect(mountItem().find('[data-part="icon"]').exists()).toBe(false);
    const icon = mountItem({ icon: Icon }).find('[data-part="icon"]');
    expect(icon.attributes('aria-hidden')).toBe('true');
  });

  it('colours a danger item, unless it is disabled', () => {
    expect(mountItem().classes()).toContain('eldra:text-text');
    expect(mountItem({ tone: 'danger' }).classes()).toContain('eldra:text-danger');
    const disabled = mountItem({ tone: 'danger', disabled: true });
    expect(disabled.classes()).toContain('eldra:text-muted');
    expect(disabled.classes()).not.toContain('eldra:text-danger');
  });

  it('puts classes on its parts', () => {
    const wrapper = mountItem({ icon: Icon, classes: { icon: 'i', label: 'l' } });
    expect(wrapper.find('[data-part="icon"]').classes()).toContain('i');
    expect(wrapper.find('[data-part="label"]').classes()).toContain('l');
  });
});

describe('on the server', () => {
  it('renders the trigger and nothing of the closed menu', async () => {
    const app = createSSRApp({ render: () => h(Menu, null, slotsFor(ITEMS, vi.fn())) });
    const html = await renderToString(app);
    expect(html).toContain('aria-haspopup="menu"');
    expect(html).not.toContain('role="menu"');
  });
});
