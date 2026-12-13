// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import DatePicker from '../DatePicker.vue';

/** No DOM at all: the picker, closed and inline, must render on the server without touching one. */
async function render(props: Record<string, unknown>): Promise<string> {
  return renderToString(
    createSSRApp({ render: () => h(DatePicker, { 'aria-label': 'Date', ...props }) })
  );
}

describe('DatePicker on the server', () => {
  it('renders closed, with its value written in the locale', async () => {
    const html = await render({ modelValue: '2026-12-13', locale: 'is-IS' });
    expect(html).toContain('13.12.2026');
    expect(html).not.toContain('role="dialog"');
  });

  it('renders a range closed', async () => {
    const html = await render({ mode: 'range', modelValue: ['2026-12-10', '2026-12-13'] });
    expect(html).toContain('role="group"');
  });

  it('renders inline with its calendar', async () => {
    const html = await render({ inline: true, modelValue: '2026-12-13', locale: 'is-IS' });
    expect(html).toContain('data-date="2026-12-13"');
  });

  it('renders the time view alone inline', async () => {
    const html = await render({ mode: 'time', inline: true, modelValue: '09:30' });
    expect(html).toContain('data-part="time"');
    expect(html).not.toContain('data-part="control"');
  });

  it('renders a closed time field', async () => {
    const html = await render({ mode: 'time', modelValue: '09:30' });
    expect(html).toContain('value="09:30"');
  });
});
