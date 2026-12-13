import { flushPromises } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSSRApp, h, nextTick, type Component } from 'vue';
import { renderToString } from 'vue/server-renderer';
import DateCalendar from '../DateCalendar.vue';
import DatePicker from '../DatePicker.vue';

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  document.body.innerHTML = '';
});

/**
 * Server-renders on 30 November and hydrates on 13 December: a page cached overnight, or a server
 * in another time zone. With no value and no focus date the month shown is "today's", which only
 * the browser can know.
 */
async function hydrate(component: Component, props: Record<string, unknown>) {
  let calendar: { focusActive(): void } | null = null;
  const app = () =>
    createSSRApp({
      render: () =>
        h(component, {
          ...props,
          ref: (instance: unknown) => (calendar = instance as typeof calendar),
        }),
    });
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 10, 30, 12));
  const html = await renderToString(app());

  vi.setSystemTime(new Date(2026, 11, 13, 12));
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  const container = document.createElement('div');
  container.innerHTML = html;
  document.body.append(container);
  app().mount(container);
  await flushPromises();
  await nextTick();
  const logged = [...warn.mock.calls, ...error.mock.calls].map(([message]) => String(message));
  return { html, container, logged, calendar: () => calendar };
}

function expectClientToday(container: HTMLElement): void {
  const dates = [...container.querySelectorAll<HTMLElement>('[data-date]')].map(
    (b) => b.dataset.date
  );
  expect(dates).toHaveLength(31);
  expect(dates.every((date) => date!.startsWith('2026-12-'))).toBe(true);
  const current = [...container.querySelectorAll<HTMLElement>('[aria-current="date"]')];
  expect(current.map((b) => b.dataset.date)).toEqual(['2026-12-13']);
  const stops = [...container.querySelectorAll<HTMLElement>('[data-date][tabindex="0"]')];
  expect(stops.map((b) => b.dataset.date)).toEqual(['2026-12-13']);
}

describe('DateCalendar with no value, server-rendered and hydrated', () => {
  it('draws no day on the server and today’s month once in the browser', async () => {
    const { html, container, logged, calendar } = await hydrate(DateCalendar, {
      locale: 'en-US',
    });
    expect(html).not.toContain('data-date');
    expect(html).not.toContain('aria-current');
    expectClientToday(container);
    expect(logged.filter((message) => /hydration/i.test(message))).toEqual([]);

    calendar()!.focusActive();
    await nextTick();
    expect((document.activeElement as HTMLElement | null)?.dataset.date).toBe('2026-12-13');
  });

  it('marks no today on the server even with a value', async () => {
    const { html, container } = await hydrate(DateCalendar, {
      locale: 'en-US',
      modelValue: { year: 2026, month: 11, day: 20 },
    });
    expect(html).toContain('data-date="2026-11-20"');
    expect(html).not.toContain('aria-current');
    expect(container.querySelector('[aria-current]')).toBeNull();
  });
});

describe('DatePicker inline with no value, server-rendered and hydrated', () => {
  it('draws no day on the server and today’s month once in the browser', async () => {
    const { html, container, logged } = await hydrate(DatePicker, {
      inline: true,
      locale: 'en-US',
      'aria-label': 'Date',
    });
    expect(html).not.toContain('data-date');
    expect(html).not.toContain('aria-current');
    expectClientToday(container);
    expect(logged.filter((message) => /hydration/i.test(message))).toEqual([]);

    container.querySelector<HTMLElement>('[data-date][tabindex="0"]')!.focus();
    expect((document.activeElement as HTMLElement | null)?.dataset.date).toBe('2026-12-13');
  });
});
