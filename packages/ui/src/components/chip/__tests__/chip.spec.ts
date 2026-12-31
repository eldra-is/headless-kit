import { nextTick } from 'vue';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { IconStar } from '@tabler/icons-vue';
import { axe } from '../../../test/axe';
import { mountNarrow, mountWith } from '../../../test/mount';
import { SELECTED_FORCED_COLORS } from '../../../utils/forcedColors';
import Chip from '../Chip.vue';
import ChipGroup from '../ChipGroup.vue';

/** Twice the length of a typical chip label. */
const LONG_LABEL = 'Hand-glazed stoneware bowl set, made to order in small batches over six weeks';

afterEach(() => {
  document.body.innerHTML = '';
  vi.restoreAllMocks();
});

describe('Chip — element and parts', () => {
  it('renders a plain span with no interactive role by default', () => {
    const wrapper = mountWith(Chip, { props: { label: 'Knitwear' } });
    expect(wrapper.element.tagName).toBe('SPAN');
    expect(wrapper.attributes('data-part')).toBe('root');
    expect(wrapper.attributes('role')).toBeUndefined();
    expect(wrapper.attributes('tabindex')).toBeUndefined();
    expect(wrapper.attributes('aria-pressed')).toBeUndefined();
    expect(wrapper.get('[data-part="label"]').text()).toBe('Knitwear');
    wrapper.unmount();
  });

  it('renders a real button when selectable', () => {
    const wrapper = mountWith(Chip, { props: { label: 'Wool', selectable: true } });
    expect(wrapper.element.tagName).toBe('BUTTON');
    expect(wrapper.attributes('type')).toBe('button');
    expect(wrapper.attributes('aria-pressed')).toBe('false');
    wrapper.unmount();
  });

  it('falls back to the label prop when no default slot is given', () => {
    const wrapper = mountWith(Chip, { props: { label: 'Ceramics' } });
    expect(wrapper.get('[data-part="label"]').text()).toBe('Ceramics');
    wrapper.unmount();
  });

  it('prefers the default slot over the label prop', () => {
    const wrapper = mountWith(Chip, {
      props: { label: 'Ignored' },
      slots: { default: 'Merino wool' },
    });
    expect(wrapper.get('[data-part="label"]').text()).toBe('Merino wool');
    wrapper.unmount();
  });

  it('renders no icon, avatar or remove button by default', () => {
    const wrapper = mountWith(Chip, { props: { label: 'Knitwear' } });
    expect(wrapper.find('[data-part="icon"]').exists()).toBe(false);
    expect(wrapper.find('[data-part="avatar"]').exists()).toBe(false);
    expect(wrapper.find('[data-part="removeButton"]').exists()).toBe(false);
    wrapper.unmount();
  });

  it('accepts a class override for every part', () => {
    const wrapper = mountWith(Chip, {
      attrs: { class: 'ring-1' },
      props: {
        label: 'Knitwear',
        removable: true,
        icon: IconStar,
        classes: {
          icon: 'text-accent',
          label: 'uppercase',
          removeButton: 'italic',
        },
      },
    });
    expect(wrapper.classes()).toContain('ring-1');
    expect(wrapper.get('[data-part="icon"]').classes()).toContain('text-accent');
    expect(wrapper.get('[data-part="label"]').classes()).toContain('uppercase');
    expect(wrapper.get('[data-part="removeButton"]').classes()).toContain('italic');
    wrapper.unmount();
  });
});

describe('Chip — remove', () => {
  it('names the remove button "Remove <label>"', () => {
    const wrapper = mountWith(Chip, { props: { label: 'Sweaters', removable: true } });
    const removeButton = wrapper.get('[data-part="removeButton"]');
    expect(removeButton.element.tagName).toBe('BUTTON');
    expect(removeButton.attributes('aria-label')).toBe('Remove Sweaters');
    wrapper.unmount();
  });

  it('emits remove on a click of the remove button, and nothing else', async () => {
    const wrapper = mountWith(Chip, { props: { label: 'Sweaters', removable: true } });
    await wrapper.get('[data-part="removeButton"]').trigger('click');
    expect(wrapper.emitted('remove')).toEqual([[]]);
    expect(wrapper.emitted('select')).toBeUndefined();
    expect(wrapper.emitted('update:selected')).toBeUndefined();
    wrapper.unmount();
  });

  it('emits remove on Backspace or Delete on the remove button', async () => {
    const wrapper = mountWith(Chip, { props: { label: 'Sweaters', removable: true } });
    const removeButton = wrapper.get('[data-part="removeButton"]');
    await removeButton.trigger('keydown', { key: 'Backspace' });
    await removeButton.trigger('keydown', { key: 'Delete' });
    expect(wrapper.emitted('remove')).toEqual([[], []]);
    wrapper.unmount();
  });

  it('emits remove on Backspace or Delete on a focused removable chip root', async () => {
    const wrapper = mountWith(Chip, { props: { label: 'Sweaters', removable: true } });
    expect(wrapper.attributes('tabindex')).toBe('0');
    await wrapper.trigger('keydown', { key: 'Backspace' });
    expect(wrapper.emitted('remove')).toEqual([[]]);
    wrapper.unmount();
  });

  it('ignores other keys on the root and the remove button', async () => {
    const wrapper = mountWith(Chip, { props: { label: 'Sweaters', removable: true } });
    await wrapper.trigger('keydown', { key: 'Enter' });
    await wrapper.get('[data-part="removeButton"]').trigger('keydown', { key: 'a' });
    expect(wrapper.emitted('remove')).toBeUndefined();
    wrapper.unmount();
  });

  it('does not remove or focus when disabled', async () => {
    const wrapper = mountWith(Chip, {
      props: { label: 'Sweaters', removable: true, disabled: true },
    });
    expect(wrapper.attributes('tabindex')).toBeUndefined();
    const removeButton = wrapper.get('[data-part="removeButton"]');
    expect((removeButton.element as HTMLButtonElement).disabled).toBe(true);
    await wrapper.trigger('keydown', { key: 'Backspace' });
    expect(wrapper.emitted('remove')).toBeUndefined();
    wrapper.unmount();
  });

  /** The private library's `FilterChip` rule, kept here too — see `Chip.vue`'s own comment. */
  it('renders a non-interactive root when both removable and selectable are set', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const wrapper = mountWith(Chip, {
      props: { label: 'Sweaters', removable: true, selectable: true },
    });
    expect(wrapper.element.tagName).toBe('SPAN');
    expect(wrapper.attributes('aria-pressed')).toBeUndefined();
    expect(wrapper.find('button').exists()).toBe(true);
    expect(wrapper.findAll('button')).toHaveLength(1);
    expect(warn).toHaveBeenCalledTimes(1);
    wrapper.unmount();
  });
});

describe('Chip — selectable', () => {
  it('toggles selected and emits update:selected and select on click', async () => {
    const wrapper = mountWith(Chip, { props: { label: 'Wool', selectable: true } });
    await wrapper.trigger('click');
    expect(wrapper.emitted('update:selected')).toEqual([[true]]);
    expect(wrapper.emitted('select')).toEqual([[true]]);
    wrapper.unmount();
  });

  it('toggles Enter/Space through native button behaviour, not a manual keydown handler', async () => {
    // A native <button> fires `click` for Enter/Space itself; asserting on a `click` trigger (not
    // `keydown`) is what proves the component does not also handle the keys itself and double-toggle.
    const wrapper = mountWith(Chip, { props: { label: 'Wool', selectable: true } });
    await wrapper.trigger('click');
    await wrapper.trigger('click');
    expect(wrapper.emitted('update:selected')).toEqual([[true], [false]]);
    wrapper.unmount();
  });

  it('fills selected with the primary role and sets aria-pressed', async () => {
    const wrapper = mountWith(Chip, { props: { label: 'Wool', selectable: true, selected: true } });
    expect(wrapper.classes()).toContain('eldra:bg-primary');
    expect(wrapper.classes()).toContain('eldra:text-primary-contrast');
    expect(wrapper.attributes('aria-pressed')).toBe('true');
    wrapper.unmount();
  });

  it('fills unselected with the surface-strong role', () => {
    const wrapper = mountWith(Chip, { props: { label: 'Wool', selectable: true } });
    expect(wrapper.classes()).toContain('eldra:bg-surface-strong');
    expect(wrapper.classes()).toContain('eldra:text-text');
    wrapper.unmount();
  });

  it.each([false, true])('marks a selected chip in forced colours (disabled: %s)', (disabled) => {
    const MARK = [...SELECTED_FORCED_COLORS.split(' '), 'eldra:forced-colors:hover:bg-[Highlight]'];
    const props = { label: 'Wool', selectable: true, disabled };
    const selected = mountWith(Chip, { props: { ...props, selected: true } });
    expect(selected.classes()).toEqual(expect.arrayContaining(MARK));
    selected.unmount();

    const unselected = mountWith(Chip, { props });
    expect(unselected.classes().filter((name) => MARK.includes(name))).toEqual([]);
    unselected.unmount();
  });

  it('manages its own state with no v-model bound', async () => {
    const wrapper = mountWith(Chip, { props: { label: 'Wool', selectable: true } });
    await wrapper.trigger('click');
    expect(wrapper.attributes('aria-pressed')).toBe('true');
    wrapper.unmount();
  });

  it('stays controlled once selected is bound: a click still emits, the prop still decides', async () => {
    const wrapper = mountWith(Chip, {
      props: { label: 'Wool', selectable: true, selected: false },
    });
    await wrapper.trigger('click');
    expect(wrapper.emitted('update:selected')).toEqual([[true]]);
    // A controlled component does not apply the change itself.
    expect(wrapper.attributes('aria-pressed')).toBe('false');
    await wrapper.setProps({ selected: true });
    expect(wrapper.attributes('aria-pressed')).toBe('true');
    wrapper.unmount();
  });

  it('does not toggle when disabled', async () => {
    const wrapper = mountWith(Chip, {
      props: { label: 'Wool', selectable: true, disabled: true },
    });
    expect((wrapper.element as HTMLButtonElement).disabled).toBe(true);
    await wrapper.trigger('click');
    expect(wrapper.emitted('update:selected')).toBeUndefined();
    wrapper.unmount();
  });

  it('disabled follows the muted, cursor-not-allowed treatment', () => {
    const wrapper = mountWith(Chip, {
      props: { label: 'Wool', selectable: true, disabled: true, selected: true },
    });
    expect(wrapper.classes()).toContain('eldra:bg-surface-strong');
    expect(wrapper.classes()).toContain('eldra:text-muted');
    expect(wrapper.classes()).toContain('eldra:cursor-not-allowed');
    wrapper.unmount();
  });
});

describe('Chip — sizes', () => {
  it('defaults to md', () => {
    const wrapper = mountWith(Chip, { props: { label: 'Wool' } });
    expect(wrapper.classes()).toContain('eldra:min-h-9');
    wrapper.unmount();
  });

  it('draws the sm size at the MultiSelect tag row height', () => {
    const wrapper = mountWith(Chip, { props: { label: 'Wool', size: 'sm' } });
    expect(wrapper.classes()).toContain('eldra:min-h-7');
    expect(wrapper.classes()).toContain('eldra:text-caption');
    wrapper.unmount();
  });
});

describe('Chip — icon and avatar', () => {
  it('renders a decorative leading icon', () => {
    const wrapper = mountWith(Chip, { props: { label: 'Organic cotton', icon: IconStar } });
    const icon = wrapper.get('[data-part="icon"]');
    const svg = icon.find('svg');
    expect(svg.exists()).toBe(true);
    expect(svg.attributes('aria-hidden')).toBe('true');
    wrapper.unmount();
  });

  it('caps the avatar at the chip icon size', () => {
    const wrapper = mountWith(Chip, { props: { label: 'Ingrid Solberg', avatar: '/ingrid.jpg' } });
    const avatarWrap = wrapper.get('[data-part="avatar"]');
    const avatarRoot = avatarWrap.get('[data-part="root"]');
    expect(avatarRoot.classes()).toContain('eldra:max-w-4');
    expect(avatarRoot.classes()).toContain('eldra:max-h-4');
    wrapper.unmount();
  });

  it('prefers avatar over icon when both are given', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const wrapper = mountWith(Chip, {
      props: { label: 'Ingrid Solberg', avatar: '/ingrid.jpg', icon: IconStar },
    });
    expect(wrapper.find('[data-part="avatar"]').exists()).toBe(true);
    expect(wrapper.find('[data-part="icon"]').exists()).toBe(false);
    expect(warn).toHaveBeenCalledTimes(1);
    wrapper.unmount();
  });

  /**
   * M13's own defect: `Avatar`'s `sm`-size icon/initials fallbacks (drawn for a 2rem circle) were
   * unscaled inside a chip's much smaller 0.875rem/1rem leading slot — a failed image nearly filled
   * the box with the icon, or overflowed it with initials. `Chip` passes `label` as the internal
   * `Avatar`'s `name`, so initials (not the icon) is the reachable fallback for a real chip.
   */
  it('falls back to initials of the chip label when the image fails, scaled for `sm`', async () => {
    const wrapper = mountWith(Chip, {
      props: { label: 'Ingrid Solberg', avatar: '/broken-image-url.jpg', size: 'sm' },
    });
    const img = wrapper.get('[data-part="avatar"] [data-part="image"]');
    await img.trigger('error');
    const initials = wrapper.get('[data-part="avatar"] [data-part="initials"]');
    expect(initials.text()).toBe('IS');
    expect(initials.classes()).toContain('eldra:[--eldra-avatar-initials-size-sm:0.33rem]');
    wrapper.unmount();
  });

  it('falls back to initials of the chip label when the image fails, scaled for `md`', async () => {
    const wrapper = mountWith(Chip, {
      props: { label: 'Ingrid Solberg', avatar: '/broken-image-url.jpg', size: 'md' },
    });
    const img = wrapper.get('[data-part="avatar"] [data-part="image"]');
    await img.trigger('error');
    const initials = wrapper.get('[data-part="avatar"] [data-part="initials"]');
    expect(initials.text()).toBe('IS');
    expect(initials.classes()).toContain('eldra:[--eldra-avatar-initials-size-sm:0.38rem]');
    wrapper.unmount();
  });

  it('shows scaled initials, not the generic icon, for an avatar with no image at all', () => {
    const wrapper = mountWith(Chip, { props: { label: 'Ingrid Solberg', avatar: '', size: 'sm' } });
    // `label` is a non-empty string, so `Avatar` always has initials to show — the generic
    // user-icon fallback is unreachable through Chip's own props.
    const initials = wrapper.find('[data-part="avatar"] [data-part="initials"]');
    expect(initials.exists()).toBe(true);
    expect(initials.text()).toBe('IS');
    expect(initials.classes()).toContain('eldra:[--eldra-avatar-initials-size-sm:0.33rem]');
    wrapper.unmount();
  });
});

describe('Chip — content', () => {
  it('never wraps a long label', () => {
    const wrapper = mountWith(Chip, { props: { label: LONG_LABEL } });
    expect(wrapper.classes()).toContain('eldra:whitespace-nowrap');
    wrapper.unmount();
  });

  it('renders inside a narrow container without overflowing', () => {
    const wrapper = mountNarrow(Chip, { props: { label: LONG_LABEL, removable: true } });
    expect(wrapper.classes()).toContain('eldra:max-w-full');
    wrapper.unmount();
  });
});

describe('Chip — accessibility', () => {
  it('has no axe violations plain, selectable or removable', async () => {
    const plain = mountWith(Chip, { props: { label: 'Knitwear' } });
    expect(await axe(plain.element)).toHaveNoViolations();
    plain.unmount();

    const selectable = mountWith(Chip, { props: { label: 'Wool', selectable: true } });
    expect(await axe(selectable.element)).toHaveNoViolations();
    selectable.unmount();

    const removable = mountWith(Chip, { props: { label: 'Sweaters', removable: true } });
    expect(await axe(removable.element)).toHaveNoViolations();
    removable.unmount();
  });

  it('has no axe violations selected, disabled, with an icon or an avatar', async () => {
    const selected = mountWith(Chip, {
      props: { label: 'Wool', selectable: true, selected: true },
    });
    expect(await axe(selected.element)).toHaveNoViolations();
    selected.unmount();

    const disabled = mountWith(Chip, {
      props: { label: 'Sweaters', removable: true, disabled: true },
    });
    expect(await axe(disabled.element)).toHaveNoViolations();
    disabled.unmount();

    const withIcon = mountWith(Chip, { props: { label: 'Organic cotton', icon: IconStar } });
    expect(await axe(withIcon.element)).toHaveNoViolations();
    withIcon.unmount();

    const withAvatar = mountWith(Chip, { props: { label: 'Ingrid Solberg', avatar: '/i.jpg' } });
    expect(await axe(withAvatar.element)).toHaveNoViolations();
    withAvatar.unmount();
  });
});

describe('ChipGroup — element and toggling', () => {
  it('renders role="group" with the given label', () => {
    const wrapper = mountWith(ChipGroup, { props: { modelValue: [], ariaLabel: 'Materials' } });
    expect(wrapper.attributes('data-part')).toBe('root');
    expect(wrapper.attributes('role')).toBe('group');
    expect(wrapper.attributes('aria-label')).toBe('Materials');
    wrapper.unmount();
  });

  it('derives each chip’s selected state from modelValue', () => {
    const wrapper = mountWith(ChipGroup, {
      props: { modelValue: ['wool'], ariaLabel: 'Materials' },
      slots: {
        default: `
          <Chip value="wool" selectable label="Wool" />
          <Chip value="cotton" selectable label="Cotton" />
        `,
      },
      global: { components: { Chip } },
    });
    const chips = wrapper.findAll('button');
    expect(chips[0]?.attributes('aria-pressed')).toBe('true');
    expect(chips[1]?.attributes('aria-pressed')).toBe('false');
    wrapper.unmount();
  });

  it('emits update:modelValue with a new array on toggle, adding and removing', async () => {
    const wrapper = mountWith(ChipGroup, {
      props: { modelValue: ['wool'], ariaLabel: 'Materials' },
      slots: {
        default: `
          <Chip value="wool" selectable label="Wool" />
          <Chip value="cotton" selectable label="Cotton" />
        `,
      },
      global: { components: { Chip } },
    });
    const chips = wrapper.findAll('button');
    await chips[1]?.trigger('click');
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([['wool', 'cotton']]);

    await chips[0]?.trigger('click');
    expect(wrapper.emitted('update:modelValue')?.[1]).toEqual([[]]);
    wrapper.unmount();
  });

  it('never mutates the array instance it was given', async () => {
    const modelValue = ['wool'];
    const wrapper = mountWith(ChipGroup, {
      props: { modelValue, ariaLabel: 'Materials' },
      slots: { default: `<Chip value="cotton" selectable label="Cotton" />` },
      global: { components: { Chip } },
    });
    await wrapper.get('button').trigger('click');
    expect(modelValue).toEqual(['wool']);
    wrapper.unmount();
  });

  it('disables every member chip, and toggling a disabled chip does nothing', async () => {
    const wrapper = mountWith(ChipGroup, {
      props: { modelValue: [], ariaLabel: 'Materials', disabled: true },
      slots: { default: `<Chip value="wool" selectable label="Wool" />` },
      global: { components: { Chip } },
    });
    const chip = wrapper.get('button');
    expect((chip.element as HTMLButtonElement).disabled).toBe(true);
    await chip.trigger('click');
    expect(wrapper.emitted('update:modelValue')).toBeUndefined();
    await nextTick();
    wrapper.unmount();
  });

  it('lets a member chip disable itself independently', () => {
    const wrapper = mountWith(ChipGroup, {
      props: { modelValue: [], ariaLabel: 'Materials' },
      slots: {
        default: `
          <Chip value="wool" selectable label="Wool" />
          <Chip value="cotton" selectable label="Cotton" disabled />
        `,
      },
      global: { components: { Chip } },
    });
    const chips = wrapper.findAll('button');
    expect((chips[0].element as HTMLButtonElement).disabled).toBe(false);
    expect((chips[1].element as HTMLButtonElement).disabled).toBe(true);
    wrapper.unmount();
  });

  it('puts a consumer class on the root', () => {
    const wrapper = mountWith(ChipGroup, {
      props: { modelValue: [], ariaLabel: 'Materials' },
      attrs: { class: 'ring-1' },
    });
    expect(wrapper.classes()).toContain('ring-1');
    wrapper.unmount();
  });

  it('has no axe violations', async () => {
    const wrapper = mountWith(ChipGroup, {
      props: { modelValue: ['wool'], ariaLabel: 'Materials' },
      slots: {
        default: `
          <Chip value="wool" selectable label="Wool" />
          <Chip value="cotton" selectable label="Cotton" />
        `,
      },
      global: { components: { Chip } },
    });
    expect(await axe(wrapper.element)).toHaveNoViolations();
    wrapper.unmount();
  });
});

describe('ChipGroup one choice', () => {
  type GroupProps = Partial<InstanceType<typeof ChipGroup>['$props']>;

  const CHIPS = `
    <Chip value="new" selectable label="Newest" />
    <Chip value="price" selectable label="Price" />
    <Chip value="name" selectable label="Name" />
  `;

  /** A group bound like `v-model`, so each activation starts from the previous one's result. */
  function mountOneChoice(props: GroupProps = {}, chips = CHIPS) {
    const wrapper = mountWith(ChipGroup, {
      props: {
        modelValue: [],
        ariaLabel: 'Sort by',
        multiple: false,
        'onUpdate:modelValue': (modelValue: string[]) => wrapper.setProps({ modelValue }),
        ...props,
      },
      slots: { default: chips },
      global: { components: { Chip } },
    });
    return wrapper;
  }

  type Wrapper = ReturnType<typeof mountOneChoice>;

  const chip = (wrapper: Wrapper, label: string) =>
    wrapper.findAll('button').find((button) => button.text() === label)!;
  const attribute = (wrapper: Wrapper, name: string) =>
    wrapper.findAll('button').map((button) => button.attributes(name));

  async function keydown(el: HTMLElement, key: string, init: KeyboardEventInit = {}) {
    // Vue drops a bubbled event sent in the same millisecond its listener was attached.
    await new Promise((resolve) => setTimeout(resolve, 2));
    el.focus();
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
    el.dispatchEvent(event);
    await nextTick();
    return event;
  }

  const press = (wrapper: Wrapper, label: string, key: string, init?: KeyboardEventInit) =>
    keydown(chip(wrapper, label).element, key, init);

  it('is a radiogroup of radios with aria-checked and no aria-pressed', () => {
    const wrapper = mountOneChoice({ modelValue: ['price'] });
    expect(wrapper.attributes('role')).toBe('radiogroup');
    expect(attribute(wrapper, 'role')).toEqual(['radio', 'radio', 'radio']);
    expect(attribute(wrapper, 'aria-checked')).toEqual(['false', 'true', 'false']);
    expect(attribute(wrapper, 'aria-pressed')).toEqual([undefined, undefined, undefined]);
    wrapper.unmount();
  });

  it('keeps toggle buttons with no radio semantics when multiple, whatever required says', async () => {
    const wrapper = mountOneChoice({ multiple: true, required: true, modelValue: ['new'] });
    expect(wrapper.attributes('role')).toBe('group');
    expect(wrapper.attributes('aria-required')).toBeUndefined();
    for (const name of ['role', 'aria-checked', 'tabindex']) {
      expect(attribute(wrapper, name)).toEqual([undefined, undefined, undefined]);
    }
    expect((await press(wrapper, 'Newest', 'ArrowRight')).defaultPrevented).toBe(false);
    expect(document.activeElement).toBe(chip(wrapper, 'Newest').element);
    await chip(wrapper, 'Newest').trigger('click');
    expect(wrapper.emitted('update:modelValue')).toEqual([[[]]]);
    wrapper.unmount();
  });

  it('replaces the selected value', async () => {
    const wrapper = mountOneChoice();
    await chip(wrapper, 'Newest').trigger('click');
    await chip(wrapper, 'Price').trigger('click');
    expect(wrapper.emitted('update:modelValue')).toEqual([[['new']], [['price']]]);
    expect(attribute(wrapper, 'aria-checked')).toEqual(['false', 'true', 'false']);
    wrapper.unmount();
  });

  it('clears the selected chip when it is activated again', async () => {
    const wrapper = mountOneChoice({ modelValue: ['price'] });
    expect(wrapper.attributes('aria-required')).toBeUndefined();
    await chip(wrapper, 'Price').trigger('click');
    expect(wrapper.emitted('update:modelValue')).toEqual([[[]]]);
    expect(attribute(wrapper, 'aria-checked')).toEqual(['false', 'false', 'false']);
    wrapper.unmount();
  });

  it('keeps the selected chip when required, and emits nothing for it', async () => {
    const wrapper = mountOneChoice({ modelValue: ['price'], required: true });
    expect(wrapper.attributes('aria-required')).toBe('true');
    await chip(wrapper, 'Price').trigger('click');
    expect(wrapper.emitted('update:modelValue')).toBeUndefined();
    expect(wrapper.findAllComponents(Chip)[1]!.emitted('select')).toBeUndefined();
    await chip(wrapper, 'Name').trigger('click');
    expect(wrapper.emitted('update:modelValue')).toEqual([[['name']]]);
    wrapper.unmount();
  });

  it('has one tab stop: the selected chip, or the first when none is', async () => {
    const wrapper = mountOneChoice();
    await nextTick();
    expect(attribute(wrapper, 'tabindex')).toEqual(['0', '-1', '-1']);
    await wrapper.setProps({ modelValue: ['name'] });
    expect(attribute(wrapper, 'tabindex')).toEqual(['-1', '-1', '0']);
    wrapper.unmount();
  });

  it('keeps the tab stop on the chip that was just cleared', async () => {
    const wrapper = mountOneChoice({ modelValue: ['price'] });
    await chip(wrapper, 'Price').trigger('click');
    expect(attribute(wrapper, 'aria-checked')).toEqual(['false', 'false', 'false']);
    expect(attribute(wrapper, 'tabindex')).toEqual(['-1', '0', '-1']);
    wrapper.unmount();
  });

  it('stays reachable when the selected or first chip is disabled, or the value is unknown', async () => {
    const wrapper = mountOneChoice(
      { modelValue: ['new'] },
      CHIPS.replace('value="new"', 'value="new" disabled')
    );
    await nextTick();
    expect(attribute(wrapper, 'tabindex')).toEqual(['-1', '0', '-1']);
    await wrapper.setProps({ modelValue: ['gone'] });
    expect(attribute(wrapper, 'tabindex')).toEqual(['-1', '0', '-1']);
    wrapper.unmount();
  });

  it.each([
    ['ArrowRight', 'Newest', 'Price', 'price'],
    ['ArrowDown', 'Newest', 'Price', 'price'],
    ['ArrowLeft', 'Name', 'Price', 'price'],
    ['ArrowUp', 'Name', 'Price', 'price'],
    ['ArrowRight', 'Name', 'Newest', 'new'],
    ['ArrowLeft', 'Newest', 'Name', 'name'],
  ])('%s on %s focuses and selects %s', async (key, from, to, value) => {
    const wrapper = mountOneChoice();
    const event = await press(wrapper, from, key);
    expect(event.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(chip(wrapper, to).element);
    expect(wrapper.emitted('update:modelValue')).toEqual([[[value]]]);
    expect(chip(wrapper, to).attributes('tabindex')).toBe('0');
    wrapper.unmount();
  });

  it('emits the chip events of a press for the chip an arrow key selects', async () => {
    const wrapper = mountOneChoice();
    await press(wrapper, 'Newest', 'ArrowRight');
    const [from, target] = wrapper.findAllComponents(Chip);
    expect(target!.emitted('select')).toEqual([[true]]);
    expect(from!.emitted('select')).toBeUndefined();
    wrapper.unmount();
  });

  it('skips a disabled chip', async () => {
    const wrapper = mountOneChoice({}, CHIPS.replace('value="price"', 'value="price" disabled'));
    await press(wrapper, 'Newest', 'ArrowRight');
    expect(wrapper.emitted('update:modelValue')).toEqual([[['name']]]);
    wrapper.unmount();
  });

  it('leaves an arrow key alone outside its own chips', async () => {
    const wrapper = mountOneChoice({}, `${CHIPS}<input />`);
    const event = await keydown(wrapper.get('input').element, 'ArrowRight');
    expect(event.defaultPrevented).toBe(false);
    expect(wrapper.emitted('update:modelValue')).toBeUndefined();
    wrapper.unmount();
  });

  it('never clears the choice when an arrow key lands on the selected chip', async () => {
    const wrapper = mountOneChoice({ modelValue: ['price'] });
    await press(wrapper, 'Newest', 'ArrowRight');
    expect(document.activeElement).toBe(chip(wrapper, 'Price').element);
    expect(wrapper.emitted('update:modelValue')).toBeUndefined();
    wrapper.unmount();
  });

  it('leaves arrow keys with a modifier to the browser', async () => {
    const wrapper = mountOneChoice();
    for (const modifier of ['altKey', 'ctrlKey', 'metaKey']) {
      const event = await press(wrapper, 'Newest', 'ArrowLeft', { [modifier]: true });
      expect(event.defaultPrevented).toBe(false);
    }
    expect(wrapper.emitted('update:modelValue')).toBeUndefined();
    wrapper.unmount();
  });

  it('follows the order on the page when a chip is inserted or removed', async () => {
    const wrapper = mountWith(
      {
        components: { Chip, ChipGroup },
        props: { values: { type: Array, required: true } },
        template: `
          <ChipGroup :modelValue="[]" ariaLabel="Sort by" :multiple="false">
            <Chip v-for="value in values" :key="value" :value="value" :label="value" selectable />
          </ChipGroup>
        `,
      },
      { props: { values: ['a', 'c'] } }
    );
    const buttons = () => wrapper.findAll('button');
    const right = (index: number) => keydown(buttons()[index]!.element, 'ArrowRight');

    await wrapper.setProps({ values: ['a', 'b', 'c'] });
    await right(0);
    expect(document.activeElement).toBe(buttons()[1]!.element);

    await wrapper.setProps({ values: ['b', 'c'] });
    expect(buttons().map((button) => button.attributes('tabindex'))).toEqual(['0', '-1']);
    await right(1);
    expect(document.activeElement).toBe(buttons()[0]!.element);
    wrapper.unmount();
  });

  it('disables every chip with the group, and restores the tab stop with it', async () => {
    const wrapper = mountOneChoice({ modelValue: ['price'], disabled: true });
    expect(wrapper.attributes('aria-disabled')).toBe('true');
    expect(wrapper.findAll('button').every((button) => button.element.disabled)).toBe(true);
    await chip(wrapper, 'Newest').trigger('click');
    expect(wrapper.emitted('update:modelValue')).toBeUndefined();
    await wrapper.setProps({ disabled: false });
    expect(attribute(wrapper, 'tabindex')).toEqual(['-1', '0', '-1']);
    wrapper.unmount();
  });

  it('switches between the modes', async () => {
    const wrapper = mountOneChoice({ modelValue: ['price'], multiple: true });
    await wrapper.setProps({ multiple: false });
    expect(attribute(wrapper, 'role')).toEqual(['radio', 'radio', 'radio']);
    expect(attribute(wrapper, 'tabindex')).toEqual(['-1', '0', '-1']);
    await wrapper.setProps({ multiple: true });
    expect(attribute(wrapper, 'aria-pressed')).toEqual(['false', 'true', 'false']);
    expect(attribute(wrapper, 'tabindex')).toEqual([undefined, undefined, undefined]);
    wrapper.unmount();
  });

  it('has no axe violations, clearable or required', async () => {
    for (const required of [false, true]) {
      const wrapper = mountOneChoice({ modelValue: required ? ['price'] : [], required });
      expect(await axe(wrapper.element)).toHaveNoViolations();
      wrapper.unmount();
    }
  });
});
