import { afterEach, describe, expect, it } from 'vitest';
import { IconDeviceDesktop, IconDeviceMobile } from '@tabler/icons-vue';
import { h, nextTick } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { axe } from '../../../test/axe';
import { mountWith } from '../../../test/mount';
import { SELECTED_FORCED_COLORS } from '../../../utils/forcedColors';
import FieldWrapper from '../../field-wrapper/FieldWrapper.vue';
import SegmentedControl from '../SegmentedControl.vue';
import type { SegmentedControlProps } from '../types';

const OPTIONS = [
  { value: 'desktop', label: 'Desktop', icon: IconDeviceDesktop },
  { value: 'phone', label: 'Phone', icon: IconDeviceMobile },
  { value: 'print', label: 'Print' },
];

let wrapper: VueWrapper;

function mountControl(props: Partial<SegmentedControlProps> = {}): VueWrapper {
  wrapper = mountWith(SegmentedControl, {
    props: { ariaLabel: 'Preview', options: OPTIONS, ...props },
  });
  return wrapper;
}

const radios = () => wrapper.findAll<HTMLInputElement>('input').map((input) => input.element);
const checked = () => radios().map((radio) => radio.checked);
const parts = (name: string) => wrapper.findAll(`[data-part="${name}"]`);

afterEach(() => wrapper.unmount());

describe('SegmentedControl', () => {
  it('renders a named radio group with one radio per option', async () => {
    mountControl({ modelValue: 'phone' });
    expect(wrapper.attributes('role')).toBe('radiogroup');
    expect(wrapper.attributes('aria-label')).toBe('Preview');
    expect(radios().map((radio) => radio.value)).toEqual(['desktop', 'phone', 'print']);
    expect(parts('label').map((label) => label.text())).toEqual(['Desktop', 'Phone', 'Print']);
    expect(parts('icon')).toHaveLength(2);
    expect(checked()).toEqual([false, true, false]);
    expect(await axe(wrapper.element)).toHaveNoViolations();
  });

  it('emits the value of a clicked option and draws it selected once the parent takes it', async () => {
    mountControl({ modelValue: 'desktop' });
    await parts('option')[1]!.trigger('click');
    expect(wrapper.emitted('update:modelValue')).toEqual([['phone']]);

    await wrapper.setProps({ modelValue: 'phone' });
    expect(checked()).toEqual([false, true, false]);
    expect(parts('option').map((o) => o.classes().includes('eldra:bg-primary'))).toEqual([
      false,
      true,
      false,
    ]);
  });

  it('stays on the held value when the parent refuses the change', async () => {
    mountControl({ modelValue: 'desktop' });
    radios()[1]!.click();
    await nextTick();
    await nextTick();
    expect(checked()).toEqual([true, false, false]);
  });

  it('keeps its own state without a v-model', async () => {
    mountControl();
    expect(checked()).toEqual([false, false, false]);
    radios()[2]!.click();
    await nextTick();
    expect(checked()).toEqual([false, false, true]);
    expect(parts('option')[2]!.classes()).toContain('eldra:bg-primary');
  });

  it('disables every option, and none can be chosen', async () => {
    mountControl({ modelValue: 'desktop', disabled: true });
    expect(radios().every((radio) => radio.disabled)).toBe(true);
    radios()[1]!.click();
    await nextTick();
    expect(wrapper.emitted('update:modelValue')).toBeUndefined();
  });

  it('disables one option alone', async () => {
    mountControl({
      modelValue: 'desktop',
      options: [OPTIONS[0]!, { ...OPTIONS[1]!, disabled: true }, OPTIONS[2]!],
    });
    expect(radios().map((radio) => radio.disabled)).toEqual([false, true, false]);
    radios()[1]!.click();
    await nextTick();
    expect(wrapper.emitted('update:modelValue')).toBeUndefined();
  });

  it('mutes a disabled option, and keeps the selected one distinct from it', () => {
    mountControl({ modelValue: 'desktop', disabled: true });
    const [selected, unselected] = parts('option').map((option) => option.classes());
    expect(selected).toEqual(
      expect.arrayContaining(['eldra:bg-surface-strong', 'eldra:text-muted'])
    );
    expect(selected).not.toContain('eldra:bg-primary');
    expect(unselected).toContain('eldra:text-muted/60');
    expect(unselected).not.toContain('eldra:bg-surface-strong');
  });

  it.each([false, true])(
    'marks only the selection in forced colours (disabled: %s)',
    (disabled) => {
      mountControl({ modelValue: 'phone', disabled });
      for (const name of SELECTED_FORCED_COLORS.split(' ')) {
        expect(parts('option').map((option) => option.classes().includes(name))).toEqual([
          false,
          true,
          false,
        ]);
      }
    }
  );

  it('draws the focus ring of the hidden radio on its option', () => {
    mountControl();
    expect(parts('option')[0]!.classes()).toContain('eldra:eldra-focus-proxy');
  });

  it('puts the given name on every radio, or one generated name', () => {
    mountControl({ name: 'preview' });
    expect(radios().map((radio) => radio.name)).toEqual(['preview', 'preview', 'preview']);
    wrapper.unmount();

    mountControl();
    const names = new Set(radios().map((radio) => radio.name));
    expect(names.size).toBe(1);
    expect([...names][0]).toMatch(/^eldra-segmented-control-/);
  });

  it('shares the full width equally between the segments', () => {
    mountControl();
    expect(wrapper.classes()).toContain('eldra:w-fit');
    wrapper.unmount();

    mountControl({ fill: true });
    expect(wrapper.classes()).toContain('eldra:w-full');
    expect(parts('option').every((o) => o.classes().includes('eldra:flex-1'))).toBe(true);
  });

  it('hides the labels visually with iconOnly, keeping them as the accessible names', async () => {
    mountControl({ iconOnly: true });
    const labels = parts('label');
    expect(radios().map((radio) => radio.labels?.[0]?.textContent?.trim())).toEqual([
      'Desktop',
      'Phone',
      'Print',
    ]);
    expect(labels.map((label) => label.classes().includes('eldra:sr-only'))).toEqual([
      true,
      true,
      false,
    ]);
    expect(parts('icon').every((icon) => icon.attributes('aria-hidden') === 'true')).toBe(true);
    expect(await axe(wrapper.element)).toHaveNoViolations();
  });

  it('appends a class to the root and to every part', () => {
    wrapper = mountWith(SegmentedControl, {
      attrs: { class: 'mt-4' },
      props: {
        ariaLabel: 'Preview',
        options: OPTIONS,
        classes: { option: 'uppercase', icon: 'text-accent', label: 'italic' },
      },
    });
    expect(wrapper.classes()).toContain('mt-4');
    expect(parts('option')[0]!.classes()).toContain('uppercase');
    expect(parts('icon')[0]!.classes()).toContain('text-accent');
    expect(parts('label')[0]!.classes()).toContain('italic');
  });

  it('is described by the error of the FieldWrapper around it', () => {
    wrapper = mountWith(FieldWrapper, {
      props: { label: 'Preview', group: true, error: 'Choose one' },
      slots: { default: () => h(SegmentedControl, { ariaLabel: 'Preview', options: OPTIONS }) },
    });
    const describedBy = wrapper.get('[role="radiogroup"]').attributes('aria-describedby');
    expect(wrapper.get(`[id="${describedBy}"]`).text()).toContain('Choose one');
  });
});
