// @vitest-environment node
import { fileURLToPath } from 'node:url';
import { chromium, type Browser, type Page } from '@playwright/test';
import vue from '@vitejs/plugin-vue';
import { build, type Rollup } from 'vite';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

const packageRoot = fileURLToPath(new URL('../../../', import.meta.url));
const source = (path: string) =>
  JSON.stringify(fileURLToPath(new URL(`../../${path}`, import.meta.url)));

/**
 * One form, as a theme writes it: a typed field, one that answers every change, a box to tick, and the
 * submit button right under them, where a message appearing or going moves it.
 */
const ENTRY = `
import { createApp, h } from 'vue';
import Button from ${source('components/button/Button.vue')};
import FieldWrapper from ${source('components/field-wrapper/FieldWrapper.vue')};
import FieldInput from ${source('vee-validate/FieldInput.vue')};
import FieldCheckbox from ${source('vee-validate/FieldCheckbox.vue')};
import Form from ${source('vee-validate/Form.vue')};
import { defineValidationRules } from ${source('vee-validate/defineRules.ts')};

defineValidationRules();
window.attempts = [];
createApp({
  render: () =>
    h(
      Form,
      {
        summary: false,
        initialValues: { email: '', code: 'ABC', terms: false },
        onSubmit: () => window.attempts.push('sent'),
        onInvalid: () => window.attempts.push('refused'),
      },
      {
        default: ({ errors }) => [
          h(FieldWrapper, { label: 'Email', error: errors.email }, () =>
            h(FieldInput, { name: 'email', rules: 'required|email' })
          ),
          h(FieldWrapper, { label: 'Code', error: errors.code }, () =>
            h(FieldInput, { name: 'code', rules: 'required|min:3', validateOnValueUpdate: true })
          ),
          h(FieldWrapper, { label: 'Terms', error: errors.terms }, () =>
            h(FieldCheckbox, { name: 'terms', label: 'I agree' })
          ),
        ],
        actions: () => h(Button, { type: 'submit' }, () => 'Send'),
      }
    ),
}).mount('#app');
`;

async function bundle(): Promise<string> {
  const output = (await build({
    configFile: false,
    root: packageRoot,
    logLevel: 'silent',
    plugins: [
      vue(),
      {
        name: 'form-entry',
        resolveId: (id) => (id === 'form-entry' ? '\0form-entry' : undefined),
        load: (id) => (id === '\0form-entry' ? ENTRY : undefined),
      },
    ],
    define: { 'process.env.NODE_ENV': '"production"' },
    build: {
      write: false,
      minify: false,
      rolldownOptions: { input: 'form-entry', output: { format: 'iife' } },
    },
  })) as Rollup.RollupOutput[] | Rollup.RollupOutput;
  const outputs = Array.isArray(output) ? output : [output];
  const chunk = outputs[0]!.output.find((item) => item.type === 'chunk');
  return (chunk as Rollup.OutputChunk).code;
}

/** Bare CSS: a message takes a line of its own, and the button is exactly as tall as that line. */
const STYLE = `
  body { margin: 20px; font: 16px/24px sans-serif; }
  [data-part='error'] { margin: 0; min-height: 40px; }
  svg { width: 16px; height: 16px; }
  button { display: block; height: 24px; padding: 0 20px; border: 0; }
`;

describe('a press on the button while a field of the form is being left', () => {
  let browser: Browser;
  let page: Page;
  let code: string;
  const pageErrors: string[] = [];

  beforeAll(async () => {
    code = await bundle();
    browser = await chromium.launch();
  }, 60_000);

  async function open(hasTouch: boolean): Promise<void> {
    await page?.context().close();
    const context = await browser.newContext({ hasTouch });
    page = await context.newPage();
    pageErrors.length = 0;
    page.on('pageerror', (error) => pageErrors.push(error.message));
    await page.setContent(`<style>${STYLE}</style><div id="app"></div>`);
    await page.addScriptTag({ content: code });
  }

  beforeEach(() => open(false));
  afterAll(() => browser?.close());

  const email = () => page.locator('input[name="email"]');
  const button = () => page.getByRole('button', { name: 'Send' });
  const attempts = () =>
    page.evaluate(() => (window as unknown as { attempts: string[] }).attempts);
  const message = () => page.locator('#app').getByText(/valid email/i);

  async function centre() {
    const box = (await button().boundingBox())!;
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  }

  /** A press as long as a hand's: the page has every chance to draw the message in between. */
  async function press(hold = 120): Promise<void> {
    const at = await centre();
    expect(at.y).toBeLessThan(page.viewportSize()!.height);
    await page.mouse.move(at.x, at.y);
    await page.mouse.down();
    await page.waitForTimeout(hold);
    await page.mouse.up();
  }

  it('submits at the first press when leaving the field makes its message appear', async () => {
    await email().fill('nobody');
    await press();
    await expect.poll(attempts).toEqual(['refused']);
    expect(await message().count()).toBe(1);
    expect(pageErrors).toEqual([]);
  });

  it('submits at the first press when leaving the field makes its message go', async () => {
    await email().fill('nobody');
    await email().blur();
    await message().waitFor();
    await email().fill('ada@example.com');
    await press();
    await expect.poll(attempts).toEqual(['sent']);
    expect(await message().count()).toBe(0);
  });

  it('submits at the first press from a field that answers every change', async () => {
    await email().fill('ada@example.com');
    await page.locator('input[name="code"]').fill('A');
    await press();
    await expect.poll(attempts).toEqual(['refused']);
  });

  it('ticks a box at the first press', async () => {
    await email().fill('nobody');
    const box = (await page.getByRole('checkbox').boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(120);
    await page.mouse.up();
    await message().waitFor();
    expect(await page.getByRole('checkbox').isChecked()).toBe(true);
  });

  it('submits at the first tap', async () => {
    await open(true);
    await email().fill('nobody');
    const at = await centre();
    await page.touchscreen.tap(at.x, at.y);
    await expect.poll(attempts).toEqual(['refused']);
  });

  it('shows the message once a press that is no click is let go of', async () => {
    await email().fill('nobody');
    await page.mouse.move(600, 400);
    await page.mouse.down();
    await page.waitForTimeout(60);
    expect(await message().count()).toBe(0);
    await page.mouse.move(700, 450);
    await page.mouse.up();
    await message().waitFor();
    expect(await email().getAttribute('aria-invalid')).toBe('true');
    expect(await attempts()).toEqual([]);
  });

  it('shows the message at once when the field is left with the keyboard', async () => {
    await email().fill('nobody');
    await page.keyboard.press('Tab');
    await message().waitFor();
    await button().focus();
    await page.keyboard.press('Enter');
    await expect.poll(attempts).toEqual(['refused']);
  });
});
