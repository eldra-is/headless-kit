// @vitest-environment jsdom
import type { EldraFormDefinition } from '@eldrajs/sdk';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { ref } from 'vue';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axe } from '../../../test/support/axe';
import { mountOptions } from '../../../test/support/mountBlock';
import { demoFormDefinition } from '../../../app/storefront/demoForms';
import type {
  StorefrontFormField,
  StorefrontForms,
  StorefrontFormSubmitResult,
} from '../../../app/storefront/formTypes';
import {
  createSiteForms,
  FORMS_KEY,
  type SiteFormsOptions,
} from '../../../app/storefront/siteForms';
import { starterFormSeeds } from '../../../app/formSeeds';
import Block from '../Block.vue';
import mock from '../mock.json';
import preview from '../preview.json';

const open: VueWrapper[] = [];
afterEach(() => open.splice(0).forEach((wrapper) => wrapper.unmount()));

function draw(
  submit: StorefrontForms['submit'] = async () => ({ ok: true, pending: false }),
  turnstileSiteKey: string | null = null,
  fields: StorefrontFormField[] = demoFormDefinition('tip', 'en-US', '')!.fields
) {
  const options = mountOptions({ entry: { id: 'tips', data: { ...mock, ...preview } } });
  options.global.provide[FORMS_KEY] = {
    definition: () => ({
      data: ref({ ...demoFormDefinition('tip', 'en-US', '')!, fields, turnstileSiteKey }),
      pending: ref(false),
      error: ref(null),
      refresh: async () => {},
    }),
    submit,
  } satisfies StorefrontForms;
  const wrapper = mount(Block, { ...options, attachTo: document.body });
  open.push(wrapper);
  return wrapper;
}
async function send(wrapper: VueWrapper) {
  await wrapper.get('form').trigger('submit');
  await vi.waitFor(() => flushPromises());
  await new Promise((resolve) => setTimeout(resolve, 20));
  await flushPromises();
}
const field = (wrapper: VueWrapper, name: string) => wrapper.get(`[name="${name}"]`);
/** Types an answer: a day as an English page takes it. */
async function type(wrapper: VueWrapper, name: string, text: string) {
  const picker = wrapper
    .findAllComponents({ name: 'DatePicker' })
    .find((candidate) => candidate.props('name') === name);
  const input = picker?.get('input[type="text"]') ?? field(wrapper, name);
  await input.setValue(text);
  await input.trigger('blur');
  await flushPromises();
}
const focused = () => document.activeElement as HTMLElement;

describe('a tip that is not ready', () => {
  it('gives the focus to what is left to do, and each line of it leads to its field', async () => {
    const submit = vi.fn<StorefrontForms['submit']>();
    const wrapper = draw(submit);
    await field(wrapper, 'email').setValue('name@');
    await send(wrapper);

    expect(submit).not.toHaveBeenCalled();
    const summary = wrapper.get('[role="alert"]');
    expect(focused()).toBe(summary.element);
    expect(summary.findAll('a').map((link) => link.text())).toEqual([
      'Tell us what happened',
      'Correct the email address',
    ]);
    await summary.findAll('a')[1]!.trigger('click');
    expect(focused()).toBe(field(wrapper, 'email').element);

    for (const name of ['message', 'email']) {
      const input = field(wrapper, name);
      expect(input.attributes('aria-invalid')).toBe('true');
      const described = input.attributes('aria-describedby')!.split(' ');
      expect(described.map((id) => document.getElementById(id)?.textContent ?? '').join()).toMatch(
        name === 'message' ? /one sentence is enough/ : /name@example\.com/
      );
    }
    expect(await axe(wrapper.element.parentElement!)).toHaveNoViolations();
  });

  it('takes a line away as its field is put right', async () => {
    const wrapper = draw();
    await send(wrapper);
    await field(wrapper, 'message').setValue('A whale in the harbour');
    await expect.poll(() => wrapper.find('[role="alert"]').exists()).toBe(false);
    expect(wrapper.find('form').exists()).toBe(true);
  });

  it('says which fields may be left empty', () => {
    const labels = draw()
      .findAll('label')
      .map((label) => label.text().replace(/\s+/g, ' '));
    expect(labels[0]).toBe('What is happening?');
    expect(labels.filter((label) => label.includes('(optional)'))).toHaveLength(3);
  });
});

describe('a date and a number the newsroom asks for', () => {
  const asked = [
    {
      id: 'from',
      type: 'date',
      required: true,
      label: 'From',
      validation: { earliest: '2027-02-01' },
    },
    { id: 'to', type: 'date', required: false, label: 'To', validation: { onOrAfter: 'from' } },
    {
      id: 'boats',
      type: 'number',
      required: false,
      label: 'Boats',
      validation: { min: 1, max: 9 },
    },
  ] as const satisfies readonly StorefrontFormField[];

  it.each([
    ['01/31/2027', '', '', /Choose February 1, 2027 or a later day/],
    ['02/03/2027', '02/02/2027', '', /same day as in “From” or a later one/],
    ['soon', '', '', /Enter a date, like 12\/24\/2027/],
    ['02/03/2027', '', 'two', /Enter a number/],
    ['02/03/2027', '', '10', /Enter 9 or less/],
  ])('refuses "%s", "%s" and "%s"', async (from, to, boats, text) => {
    const submit = vi.fn<StorefrontForms['submit']>();
    const wrapper = draw(submit, null, [...asked]);
    await type(wrapper, 'from', from);
    await type(wrapper, 'to', to);
    await type(wrapper, 'boats', boats);
    await send(wrapper);
    expect(wrapper.text()).toMatch(text);
    expect(submit).not.toHaveBeenCalled();
  });

  it('sends the days as the platform reads them', async () => {
    const submit = vi.fn<StorefrontForms['submit']>(async () => ({ ok: true, pending: false }));
    const wrapper = draw(submit, null, [...asked]);
    await type(wrapper, 'from', '02/03/2027');
    await type(wrapper, 'to', '02/03/2027');
    await type(wrapper, 'boats', '2,5');
    await send(wrapper);
    expect(submit).toHaveBeenCalledWith('tip', {
      values: { from: '2027-02-03', to: '2027-02-03', boats: '2,5' },
    });
  });
});

describe('a tip that is sent', () => {
  it('sends what was written, and thanks for it where the form was', async () => {
    const submit = vi.fn<StorefrontForms['submit']>(async () => ({ ok: true, pending: false }));
    const wrapper = draw(submit);
    await field(wrapper, 'message').setValue('  A whale in the harbour ');
    await field(wrapper, 'may_name').setValue(true);
    await send(wrapper);

    expect(submit).toHaveBeenCalledWith('tip', {
      values: { message: 'A whale in the harbour', name: '', email: '', phone: '', may_name: true },
    });
    expect(wrapper.find('form').exists()).toBe(false);
    expect(focused().getAttribute('role')).toBe('status');
    expect(focused().textContent).toContain('Thank you, we have it');
    expect(await axe(wrapper.element.parentElement!)).toHaveNoViolations();
  });

  it.each<[string, Extract<StorefrontFormSubmitResult, { ok: false }>, string]>([
    ['cannot be taken', { ok: false, reason: 'unavailable' }, 'We could not send your tip'],
    ['is one of many', { ok: false, reason: 'rate-limited' }, 'Too many tips came at once'],
    [
      'is refused by the platform',
      { ok: false, reason: 'invalid', errors: { gone: ['Nobody asked'] }, form: ['Not now'] },
      'Not nowNobody asked',
    ],
  ])('keeps every word when it %s', async (_name, result, text) => {
    const wrapper = draw(async () => result);
    await field(wrapper, 'message').setValue('A whale');
    await send(wrapper);
    expect(focused().getAttribute('role')).toBe('alert');
    expect(focused().textContent).toContain(text);
    expect((field(wrapper, 'message').element as HTMLTextAreaElement).value).toBe('A whale');
  });

  it('no longer says so once something else is to be put right', async () => {
    const wrapper = draw(async () => ({ ok: false, reason: 'unavailable' }));
    await field(wrapper, 'message').setValue('A whale');
    await send(wrapper);
    expect(wrapper.get('[role="alert"]').text()).toContain('We could not send your tip');
    await field(wrapper, 'email').setValue('name@');
    await send(wrapper);
    expect(wrapper.get('[role="alert"]').text()).toContain('Correct the email address');
    expect(wrapper.get('[role="alert"]').text()).not.toContain('We could not send your tip');
  });

  it('shows what the platform says of a field at the field', async () => {
    const wrapper = draw(async () => ({
      ok: false,
      reason: 'invalid',
      errors: { phone: ['No such number'] },
      form: [],
    }));
    await field(wrapper, 'message').setValue('A whale');
    await send(wrapper);
    expect(wrapper.get('[role="alert"]').text()).toContain('Correct “Phone”');
    expect(field(wrapper, 'phone').attributes('aria-invalid')).toBe('true');
  });

  it('waits for the spam check when there is one', async () => {
    const submit = vi.fn<StorefrontForms['submit']>();
    const wrapper = draw(submit, 'site-key');
    await field(wrapper, 'message').setValue('A whale');
    await send(wrapper);
    expect(submit).not.toHaveBeenCalled();
    expect(wrapper.get('[role="alert"]').text()).toMatch(/spam check/);
  });
});

describe('the form on an Icelandic page', () => {
  it('is in Icelandic, with the labels the theme gives its form', () => {
    const options = mountOptions(
      { entry: { id: 'tips', data: { formKey: 'tip' } } },
      { locale: 'is-IS' }
    );
    options.global.provide[FORMS_KEY] = createSiteForms({
      client: {} as SiteFormsOptions['client'],
      built: {
        tip: {
          key: 'tip',
          name: 'Tip',
          fields: starterFormSeeds()[0]!.fields,
          success: {},
        } as unknown as EldraFormDefinition,
      },
      locale: () => 'is-IS',
    });
    const wrapper = mount(Block, options);
    open.push(wrapper);
    expect(wrapper.findAll('label').map((label) => label.text())).toEqual([
      'Hvað er að frétta?',
      expect.stringMatching(/^Nafn\s*\((má sleppa|valfrjálst)\)$/),
      expect.stringMatching(/^Netfang\s*\((má sleppa|valfrjálst)\)$/),
      expect.stringMatching(/^Sími\s*\((má sleppa|valfrjálst)\)$/),
      'Það má nefna mig í fréttinni',
    ]);
    expect(wrapper.get('form').attributes('aria-label')).toBe('Senda ábendingu');
  });
});
