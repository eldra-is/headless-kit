import { afterEach, describe, expect, it } from 'vitest';
import { axe } from '../../../test/axe';
import { mountWith } from '../../../test/mount';
import ProgressBar from '../ProgressBar.vue';
import type { ProgressBarProps, ProgressBarTone } from '../types';

function mountBar(props: Partial<ProgressBarProps> = {}) {
  const wrapper = mountWith(ProgressBar, { props: { value: 40, ariaLabel: 'Seats', ...props } });
  const fill = wrapper.get<HTMLElement>('[data-part="fill"]');
  return { wrapper, fill };
}

afterEach(() => {
  document.body.innerHTML = '';
});

describe('ProgressBar', () => {
  it('is a named progressbar out of 100 by default', () => {
    const { wrapper, fill } = mountBar();
    expect(wrapper.attributes()).toMatchObject({
      role: 'progressbar',
      'aria-label': 'Seats',
      'aria-valuenow': '40',
      'aria-valuemin': '0',
      'aria-valuemax': '100',
    });
    expect(wrapper.attributes('aria-valuetext')).toBeUndefined();
    expect(wrapper.text()).toBe('');
    expect(fill.element.style.width).toBe('40%');
  });

  it('reads valueText and measures against max', () => {
    const { wrapper, fill } = mountBar({ value: 8, max: 10, valueText: '8 of 10 seats' });
    expect(wrapper.attributes('aria-valuetext')).toBe('8 of 10 seats');
    expect(wrapper.attributes('aria-valuenow')).toBe('8');
    expect(wrapper.attributes('aria-valuemax')).toBe('10');
    expect(fill.element.style.width).toBe('80%');
  });

  it.each([
    { case: 'below 0', value: -5, max: 10, now: '0', valuemax: '10', width: '0%' },
    { case: 'above max', value: 15, max: 10, now: '10', valuemax: '10', width: '100%' },
    { case: 'max of 0', value: 0, max: 0, now: '0', valuemax: '0', width: '0%' },
    { case: 'value over a max of 0', value: 5, max: 0, now: '0', valuemax: '0', width: '0%' },
    { case: 'NaN value', value: NaN, max: 10, now: '0', valuemax: '10', width: '0%' },
    { case: 'NaN max', value: 5, max: NaN, now: '0', valuemax: '0', width: '0%' },
    { case: 'negative max', value: -5, max: -10, now: '0', valuemax: '0', width: '0%' },
  ])('stays within the bar: $case', ({ value, max, now, valuemax, width }) => {
    const { wrapper, fill } = mountBar({ value, max });
    expect(wrapper.attributes('aria-valuenow')).toBe(now);
    expect(wrapper.attributes('aria-valuemax')).toBe(valuemax);
    expect(fill.element.style.width).toBe(width);
  });

  it('follows a changed value', async () => {
    const { wrapper, fill } = mountBar();
    await wrapper.setProps({ value: 75 });
    expect(wrapper.attributes('aria-valuenow')).toBe('75');
    expect(fill.element.style.width).toBe('75%');
  });

  it.each<[ProgressBarTone | undefined, string]>([
    [undefined, 'eldra:bg-primary'],
    ['success', 'eldra:bg-success'],
    ['warning', 'eldra:bg-warning'],
    ['danger', 'eldra:bg-danger'],
  ])('fills tone %s with %s', (tone, fillClass) => {
    expect(mountBar({ tone }).fill.classes()).toContain(fillClass);
  });

  it('stays visible in forced colours, which drop both backgrounds', () => {
    const { wrapper, fill } = mountBar();
    expect(wrapper.classes()).toContain('eldra:forced-colors:outline');
    expect(fill.classes()).toContain('eldra:forced-colors:bg-[Highlight]');
  });

  it('takes class on the track and classes.fill on the fill', () => {
    const wrapper = mountWith(ProgressBar, {
      props: { value: 40, ariaLabel: 'Seats', classes: { fill: 'my-fill' } },
      attrs: { class: 'my-track' },
    });
    expect(wrapper.classes()).toContain('my-track');
    expect(wrapper.get('[data-part="fill"]').classes()).toContain('my-fill');
  });

  it.each([
    { value: 8, max: 10, valueText: '8 of 10 seats' },
    { value: 0, max: 0 },
  ])('has no axe violations for %o', async (props) => {
    expect(await axe(mountBar(props).wrapper.element)).toHaveNoViolations();
  });
});
