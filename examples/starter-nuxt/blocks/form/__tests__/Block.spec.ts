// @vitest-environment jsdom
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { reactive, ref } from 'vue';
import { axe } from '../../../test/support/axe';
import Block from '../Block.vue';
import mock from '../mock.json';
import { mountOptions } from '../../../test/support/mountBlock';
import { hydrateBlock, hydrationWarnings, renderBlockHtml } from '../../../test/support/hydrate';
import { CURRENT_PAGE_KEY } from '../../../app/composables/useCurrentPage';
import { STOREFRONT_KEY } from '../../../app/storefront/types';
import type {
  StorefrontFormDefinition,
  StorefrontFormField,
  StorefrontFormSubmitResult,
  StorefrontSource,
} from '../../../app/storefront/types';
import { createDemoStorefront } from '../../../app/storefront/demo';
import enUS from '../../../i18n/en-US.json';

/** Only what the block requires: `preset`, `formKey`, `heading`. */
const bare = { preset: 'default', formKey: 'contact', heading: 'Send us a message' };

type Submit = StorefrontSource['forms']['submit'];

/** The demo storefront with `forms.submit` replaced, and optionally a Turnstile site key on the
 *  definition — the two things a spec here needs to steer. */
function withForms(options: {
  submit?: Submit;
  turnstileSiteKey?: string;
  successRedirect?: string;
  locale?: string;
  fields?: StorefrontFormField[];
}) {
  const base = createDemoStorefront({ formLocale: options.locale });
  return {
    ...base,
    forms: {
      definition: (key: Parameters<StorefrontSource['forms']['definition']>[0]) => {
        const result = base.forms.definition(key);
        if (
          options.turnstileSiteKey === undefined &&
          options.successRedirect === undefined &&
          options.fields === undefined
        ) {
          return result;
        }
        const { data } = result;
        return {
          ...result,
          get data() {
            return {
              get value(): StorefrontFormDefinition | null {
                return data.value === null
                  ? null
                  : {
                      ...data.value,
                      turnstileSiteKey: options.turnstileSiteKey ?? null,
                      successRedirect: options.successRedirect ?? null,
                      ...(options.fields ? { fields: options.fields } : {}),
                    };
              },
            } as typeof data;
          },
        };
      },
      submit: options.submit ?? base.forms.submit,
    },
  };
}

const trackedWrappers: VueWrapper[] = [];
afterEach(() => {
  vi.unstubAllGlobals();
  for (const wrapper of trackedWrappers.splice(0)) wrapper.unmount();
  document.head.querySelectorAll('script[src*="turnstile"]').forEach((node) => node.remove());
  delete (window as { turnstile?: unknown }).turnstile;
});

async function mountForm(
  data: Record<string, unknown>,
  options: {
    submit?: Submit;
    turnstileSiteKey?: string;
    successRedirect?: string;
    locale?: string;
    fields?: StorefrontFormField[];
  } = {}
) {
  const base = mountOptions({ entry: { id: 'e1', data } }, { locale: options.locale });
  const custom =
    options.submit ||
    options.turnstileSiteKey !== undefined ||
    options.successRedirect !== undefined ||
    options.fields !== undefined
      ? { [STOREFRONT_KEY]: withForms(options) }
      : {};
  const wrapper = mount(Block, {
    ...base,
    attachTo: document.body,
    global: { ...base.global, provide: { ...base.global.provide, ...custom } },
  });
  trackedWrappers.push(wrapper);
  await flushPromises();
  return wrapper;
}

const ok = (pending = false): Submit => vi.fn(async () => ({ ok: true, pending }));

async function submit(wrapper: VueWrapper) {
  await wrapper.find('form').trigger('submit');
  await flushPromises();
}

async function fillContact(wrapper: VueWrapper) {
  await wrapper.find('input[name="name"]').setValue('Anna Jónsdóttir');
  await wrapper.find('input[name="email"]').setValue('anna@example.is');
  await wrapper.find('textarea[name="message"]').setValue('Where is my order, please?');
}

describe('form block', () => {
  describe('rendering from the definition', () => {
    it('renders every field of the form the key names, labelled, with no axe violations', async () => {
      const wrapper = await mountForm(mock);
      expect(wrapper.text()).toContain(mock.heading);
      expect(wrapper.text()).toContain(mock.text);
      for (const label of ['Name', 'Email address', 'Message']) {
        expect(wrapper.find('label').exists()).toBe(true);
        expect(wrapper.text()).toContain(label);
      }
      const name = wrapper.get('input[name="name"]');
      const label = wrapper.get(`label[for="${name.attributes('id')}"]`);
      expect(label.text()).toContain('Name');
      expect(wrapper.get('input[name="email"]').attributes('type')).toBe('email');
      expect(wrapper.get('input[name="email"]').attributes('autocomplete')).toBe('email');
      expect(wrapper.find('textarea[name="message"]').exists()).toBe(true);
      expect(await axe(wrapper.element)).toHaveNoViolations();
    });

    it('renders the bare, required-fields-only content with the default button label', async () => {
      const wrapper = await mountForm(bare);
      expect(wrapper.get('button[type="submit"]').text()).toBe(enUS.form.submit);
      expect(await axe(wrapper.element)).toHaveNoViolations();
    });

    it('renders the fields in the page locale', async () => {
      const wrapper = await mountForm(mock, { locale: 'is-IS', submit: ok() });
      expect(wrapper.text()).toContain('Netfang');
      expect(wrapper.text()).toContain('Skilaboð');
    });

    it('is one h2, and the form is named by it or by the form name', async () => {
      const wrapper = await mountForm(mock);
      expect(wrapper.findAll('h1')).toHaveLength(0);
      expect(wrapper.findAll('h2')).toHaveLength(1);
      expect(wrapper.get('form').attributes('aria-label')).toBe('Contact');
      expect(wrapper.get('section').attributes('aria-labelledby')).toBe(
        wrapper.get('h2').attributes('id')
      );
    });

    it.each(['default', 'inline'] as const)(
      'renders the %s layout with no axe violations',
      async (variant) => {
        const wrapper = await mountForm({ ...mock, preset: variant });
        expect(await axe(wrapper.element)).toHaveNoViolations();
      }
    );

    it('the inline layout puts a single field and the button on one grid row', async () => {
      const wrapper = await mountForm({ ...mock, preset: 'inline', formKey: 'newsletter' });
      expect(wrapper.get('[data-part="fields"]').classes().join(' ')).toContain(
        'grid-cols-[1fr_auto]'
      );
      const fields = wrapper.get('[data-part="fields"]');
      expect(fields.find('button[type="submit"]').exists()).toBe(true);
      expect(await axe(wrapper.element)).toHaveNoViolations();
    });

    describe('the consent sentence of a subscribing form', () => {
      const SENTENCE =
        'I want to receive the newsletter from Northwind Goods. I can unsubscribe at any time.';

      it('shows it under the submit button, tied to it with aria-describedby', async () => {
        const wrapper = await mountForm({ ...mock, formKey: 'newsletter' });
        const sentence = wrapper.get('[data-part="consent-sentence"]');
        expect(sentence.text()).toBe(SENTENCE);
        expect(wrapper.get('button[type="submit"]').attributes('aria-describedby')).toBe(
          sentence.attributes('id')
        );
        expect(await axe(wrapper.element)).toHaveNoViolations();
      });

      it('shows it for the inline preset too, in the page’s locale', async () => {
        const wrapper = await mountForm(
          { ...mock, preset: 'inline', formKey: 'newsletter' },
          { locale: 'is-IS', submit: ok() }
        );
        expect(wrapper.get('[data-part="consent-sentence"]').text()).toBe(
          'Ég vil fá fréttabréf frá Northwind Goods. Ég get skráð mig úr áskrift hvenær sem er.'
        );
      });

      it('shows nothing on a form that does not subscribe', async () => {
        const wrapper = await mountForm(mock);
        expect(wrapper.find('[data-part="consent-sentence"]').exists()).toBe(false);
        expect(wrapper.get('button[type="submit"]').attributes('aria-describedby')).toBeUndefined();
      });
    });

    it('an inline form of several fields falls back to stacked fields and an actions row', async () => {
      const wrapper = await mountForm({ ...mock, preset: 'inline' });
      expect(wrapper.get('[data-part="fields"]').classes().join(' ')).not.toContain(
        'grid-cols-[1fr_auto]'
      );
      expect(wrapper.get('[data-part="actions"]').find('button[type="submit"]').exists()).toBe(
        true
      );
    });

    it('renders on a primary background with no axe violations', async () => {
      const wrapper = await mountForm({ ...mock, sectionBackground: 'primary' });
      expect(await axe(wrapper.element)).toHaveNoViolations();
    });

    it('says so, and renders no form, for a key the platform does not know', async () => {
      const wrapper = await mountForm({ ...bare, formKey: 'nope' });
      expect(wrapper.find('form').exists()).toBe(false);
      expect(wrapper.get('[role="alert"]').text()).toBe(enUS.form.loadFailed);
      expect(await axe(wrapper.element)).toHaveNoViolations();
    });
  });

  describe('dates, help, limits and prefill', () => {
    const STAY: StorefrontFormField[] = [
      { id: 'room', type: 'text', required: false, label: 'Room', prefill: 'pageTitle' },
      {
        id: 'arrival',
        type: 'date',
        required: true,
        label: 'Arrival',
        helpText: 'We open from 3 pm.',
        prefill: 'query',
      },
      {
        id: 'departure',
        type: 'date',
        required: true,
        label: 'Departure',
        validation: { onOrAfter: 'arrival' },
      },
      {
        id: 'guests',
        type: 'number',
        required: true,
        label: 'Guests',
        validation: { min: 1, max: 6 },
      },
      {
        id: 'dog',
        type: 'checkbox',
        required: false,
        label: 'Bringing a dog',
        helpText: 'Dogs stay free.',
      },
    ];
    afterEach(() => window.history.replaceState(null, '', '/'));

    const type = async (wrapper: VueWrapper, name: string, text: string) => {
      const input = wrapper
        .findAllComponents({ name: 'DatePicker' })
        .find((picker) => picker.props('name') === name)!
        .get('input[type="text"]');
      await input.setValue(text);
      await input.trigger('blur');
      await flushPromises();
    };

    it('shows a date picker and the help under a field and under a tick box', async () => {
      const wrapper = await mountForm(mock, { fields: STAY });
      expect(wrapper.findAllComponents({ name: 'DatePicker' })).toHaveLength(2);
      expect(wrapper.text()).toContain('We open from 3 pm.');
      const box = wrapper.get('input[type="checkbox"]');
      expect(
        document.getElementById(box.attributes('aria-describedby')!)?.textContent?.trim()
      ).toBe('Dogs stay free.');
      expect(await axe(wrapper.element)).toHaveNoViolations();
    });

    it('holds a day to the one it follows and a number to its limits, then sends both', async () => {
      const send = ok();
      const wrapper = await mountForm(mock, { fields: STAY, submit: send });
      await type(wrapper, 'arrival', '06/10/2027');
      await type(wrapper, 'departure', '06/08/2027');
      await wrapper.get('input[name="guests"]').setValue('7');
      await submit(wrapper);
      expect(send).not.toHaveBeenCalled();
      expect(wrapper.text()).toContain('Choose the same day as in “Arrival” or a later one.');
      expect(wrapper.text()).toContain('Enter 6 or less.');

      await type(wrapper, 'departure', '06/12/2027');
      await wrapper.get('input[name="guests"]').setValue('2');
      await submit(wrapper);
      expect(send).toHaveBeenCalledWith(
        'contact',
        expect.objectContaining({
          values: {
            room: '',
            arrival: '2027-06-10',
            departure: '2027-06-12',
            guests: '2',
            dog: false,
          },
        })
      );
    });

    const inputOf = (wrapper: VueWrapper, name: string): HTMLInputElement =>
      wrapper
        .findAllComponents({ name: 'DatePicker' })
        .find((picker) => picker.props('name') === name)!
        .get<HTMLInputElement>('input[type="text"]').element;
    const sentenceOf = (wrapper: VueWrapper, name: string): string =>
      (inputOf(wrapper, name).getAttribute('aria-describedby') ?? '')
        .split(' ')
        .map((id) => document.getElementById(id)?.textContent ?? '')
        .join(' ');
    const press = async (wrapper: VueWrapper): Promise<void> => {
      wrapper.get<HTMLButtonElement>('button[type="submit"]').element.click();
      await flushPromises();
      await new Promise((resolve) => setTimeout(resolve, 20));
      await flushPromises();
    };

    it('says why a day is refused, and lets it through once the other day has moved', async () => {
      const send = ok();
      const wrapper = await mountForm(mock, { fields: STAY, submit: send });
      await wrapper.get('input[name="guests"]').setValue('2');
      await type(wrapper, 'arrival', '06/10/2027');
      await type(wrapper, 'departure', '06/08/2027');
      await press(wrapper);
      expect(send).not.toHaveBeenCalled();
      expect(sentenceOf(wrapper, 'departure')).toContain('Choose the same day as in “Arrival”');

      await type(wrapper, 'arrival', '06/01/2027');
      await press(wrapper);
      expect(send).toHaveBeenCalledTimes(1);
      expect(vi.mocked(send).mock.calls[0]![1].values).toMatchObject({
        arrival: '2027-06-01',
        departure: '2027-06-08',
      });
    });

    it('asks for a date as the field takes it', async () => {
      const wrapper = await mountForm(mock, { fields: STAY });
      await type(wrapper, 'arrival', 'soon');
      await press(wrapper);
      const hint = /like ([\d./]+)/.exec(sentenceOf(wrapper, 'arrival'))?.[1];
      await type(wrapper, 'arrival', hint ?? '');
      expect(wrapper.findComponent({ name: 'DatePicker' }).props('modelValue')).toBe('2027-12-24');
    });

    it('follows an address that changes, and leaves what the visitor wrote', async () => {
      const page = reactive({ title: '', path: '/ask', publishedAt: null, search: '' });
      window.history.replaceState(null, '', '/ask?note=Sea');
      const base = mountOptions({ entry: { id: 'e1', data: mock } });
      const fields: StorefrontFormField[] = [
        { id: 'note', type: 'text', required: false, label: 'Note', prefill: 'query' },
        { id: 'more', type: 'text', required: false, label: 'More' },
      ];
      const wrapper = mount(Block, {
        ...base,
        attachTo: document.body,
        global: {
          ...base.global,
          provide: {
            ...base.global.provide,
            [STOREFRONT_KEY]: withForms({ fields }),
            [CURRENT_PAGE_KEY]: page,
          },
        },
      });
      trackedWrappers.push(wrapper);
      await flushPromises();
      const note = () => wrapper.get<HTMLInputElement>('input[name="note"]');
      const goTo = async (query: string): Promise<void> => {
        window.history.pushState(null, '', `/ask${query}#ask`);
        page.search = query;
        await flushPromises();
      };
      expect(note().element.value).toBe('Sea');
      await wrapper.get('input[name="more"]').setValue('Two nights');
      await goTo('?note=Garden');
      expect(note().element.value).toBe('Garden');
      expect(wrapper.get<HTMLInputElement>('input[name="more"]').element.value).toBe('Two nights');
      await note().setValue('Mine');
      await goTo('?note=Sea');
      expect(note().element.value).toBe('Mine');
    });

    it('starts on what the address and the page say', async () => {
      window.history.replaceState(null, '', '/rooms/sea?arrival=2027-07-01&guests=3');
      const base = mountOptions({ entry: { id: 'e1', data: mock } });
      const wrapper = mount(Block, {
        ...base,
        attachTo: document.body,
        global: {
          ...base.global,
          provide: {
            ...base.global.provide,
            [STOREFRONT_KEY]: withForms({ fields: STAY }),
            [CURRENT_PAGE_KEY]: {
              title: 'Sea room',
              path: '/rooms/sea',
              publishedAt: null,
              search: '',
            },
          },
        },
      });
      trackedWrappers.push(wrapper);
      await flushPromises();
      expect(wrapper.get<HTMLInputElement>('input[name="room"]').element.value).toBe('Sea room');
      expect(wrapper.findComponent({ name: 'DatePicker' }).props('modelValue')).toBe('2027-07-01');
      expect(wrapper.get<HTMLInputElement>('input[name="guests"]').element.value).toBe('');
    });
  });

  describe('keyboard', () => {
    it('reaches each field in definition order, then the button; the honeypot is never tabbable', async () => {
      const wrapper = await mountForm(mock);
      const tabbable = [
        ...wrapper.element.querySelectorAll<HTMLElement>(
          'input, textarea, select, button, a[href], [tabindex]'
        ),
      ].filter((element) => {
        if (element.closest('[inert]')) return false;
        return element.getAttribute('tabindex') !== '-1';
      });
      const names = tabbable.map((element) => element.getAttribute('name') ?? element.tagName);
      expect(names.indexOf('name')).toBeLessThan(names.indexOf('email'));
      expect(names.indexOf('email')).toBeLessThan(names.indexOf('message'));
      expect(names.at(-1)).toBe('BUTTON');
      expect(names).not.toContain('website');
      const honeypot = wrapper.get('input[name="website"]');
      expect(honeypot.element.closest('[inert]')).not.toBeNull();
      expect(honeypot.element.closest('[aria-hidden="true"]')).not.toBeNull();
    });

    it('moves focus to the first invalid field on a failed submit', async () => {
      const wrapper = await mountForm(mock);
      await submit(wrapper);
      expect(document.activeElement).toBe(wrapper.get('input[name="name"]').element);
    });

    it('moves focus to the status panel on success, which holds the confirmation', async () => {
      const wrapper = await mountForm(mock, { submit: ok() });
      await fillContact(wrapper);
      await submit(wrapper);
      const status = wrapper.get('[role="status"][tabindex="-1"]');
      expect(document.activeElement).toBe(status.element);
      expect(status.text()).toContain(enUS.form.successTitle);
      expect(status.text()).toContain('Thanks. We reply within one business day');
      expect(wrapper.find('form').exists()).toBe(false);
      expect(await axe(wrapper.element)).toHaveNoViolations();
    });
  });

  describe('field-keyed errors', () => {
    it('shows a failed local check under the field it names, and sends nothing', async () => {
      const send = ok();
      const wrapper = await mountForm(mock, { submit: send });
      await wrapper.find('input[name="email"]').setValue('not an email');
      await submit(wrapper);

      expect(send).not.toHaveBeenCalled();
      const email = wrapper.get('input[name="email"]');
      expect(email.attributes('aria-invalid')).toBe('true');
      const describedBy = email.attributes('aria-describedby') ?? '';
      expect(wrapper.get(`[id="${describedBy.split(' ')[0]}"]`).text()).toContain(
        'Enter a full email address'
      );
      expect(wrapper.get('input[name="name"]').attributes('aria-invalid')).toBe('true');
      expect(wrapper.get('textarea[name="message"]').attributes('aria-invalid')).toBe('true');
      expect(wrapper.get('input[name="topic"]').attributes('aria-invalid')).toBeUndefined();
      expect(await axe(wrapper.element)).toHaveNoViolations();
    });

    it('applies the definition’s own length rule', async () => {
      const wrapper = await mountForm(mock, { submit: ok() });
      await fillContact(wrapper);
      await wrapper.find('textarea[name="message"]').setValue('short');
      await submit(wrapper);
      expect(wrapper.text()).toContain('Use at least 10 characters.');
    });

    it('clears a field’s error once the corrected field is left, and a retry is not gated', async () => {
      const send = ok();
      const wrapper = await mountForm(mock, { submit: send });
      await submit(wrapper);
      expect(wrapper.get('input[name="name"]').attributes('aria-invalid')).toBe('true');
      await wrapper.find('input[name="name"]').setValue('Anna');
      await wrapper.find('input[name="name"]').trigger('blur');
      await flushPromises();
      expect(wrapper.get('input[name="name"]').attributes('aria-invalid')).toBeUndefined();
      await wrapper.find('input[name="email"]').setValue('anna@example.is');
      await wrapper.find('textarea[name="message"]').setValue('A long enough message.');
      await submit(wrapper);
      expect(send).toHaveBeenCalledOnce();
    });

    it('shows the platform’s 422 messages under the fields they are keyed by, verbatim', async () => {
      const send: Submit = vi.fn(async () => ({
        ok: false as const,
        reason: 'invalid' as const,
        errors: { email: ['That domain does not accept mail.'], message: ['Too spammy.'] },
        form: ['Check the highlighted answers.'],
      }));
      const wrapper = await mountForm(mock, { submit: send });
      await fillContact(wrapper);
      await submit(wrapper);

      expect(send).toHaveBeenCalledOnce();
      expect(wrapper.text()).toContain('That domain does not accept mail.');
      expect(wrapper.text()).toContain('Too spammy.');
      expect(wrapper.get('input[name="email"]').attributes('aria-invalid')).toBe('true');
      expect(wrapper.get('input[name="name"]').attributes('aria-invalid')).toBeUndefined();
      expect(wrapper.get('[role="alert"]').text()).toContain('Check the highlighted answers.');
      expect(document.activeElement).toBe(wrapper.get('input[name="email"]').element);
      expect(wrapper.find('form').exists()).toBe(true);
      expect(await axe(wrapper.element)).toHaveNoViolations();
    });

    it('keeps a message for a field this form does not render, instead of dropping it', async () => {
      const send: Submit = vi.fn(async () => ({
        ok: false as const,
        reason: 'invalid' as const,
        errors: { ghost: ['Unknown field.'] },
        form: [],
      }));
      const wrapper = await mountForm(mock, { submit: send });
      await fillContact(wrapper);
      await submit(wrapper);
      expect(wrapper.get('[role="alert"]').text()).toContain('Unknown field.');
    });

    it.each([
      ['rate-limited', enUS.form.rateLimited],
      ['too-large', enUS.form.tooLarge],
      ['unavailable', enUS.form.unavailable],
      ['unsupported', enUS.form.unsupported],
    ] as const)(
      'says what a %s refusal means, keeps the answers and allows a retry',
      async (reason, message) => {
        const send: Submit = vi.fn(async () => ({ ok: false as const, reason }));
        const wrapper = await mountForm(mock, { submit: send });
        await fillContact(wrapper);
        await submit(wrapper);

        expect(wrapper.get('[role="alert"]').text()).toContain(message);
        expect(wrapper.get('input[name="name"]').element).toHaveProperty(
          'value',
          'Anna Jónsdóttir'
        );
        await submit(wrapper);
        expect(send).toHaveBeenCalledTimes(2);
      }
    );
  });

  describe('the definition’s rules, one test per kind', () => {
    const answer = (extra: Partial<StorefrontFormField>): StorefrontFormField => ({
      id: 'answer',
      type: 'text',
      required: false,
      label: 'Answer',
      ...extra,
    });

    it.each([
      ['required', { required: true }, '', 'Answer is required.'],
      ['email', { type: 'email' }, 'anna@', 'Enter a full email address'],
      ['number', { type: 'number' }, 'twelve', enUS.form.invalidNumber],
      ['url', { type: 'url' }, 'example.com', enUS.form.invalidUrl],
      ['minLength', { validation: { minLength: 3 } }, ' ab ', 'Use at least 3 characters.'],
      ['maxLength', { validation: { maxLength: 4 } }, 'abcdef', 'Use at most 4 characters.'],
      ['pattern', { validation: { pattern: '[0-9]+' } }, 'abc', enUS.form.invalidFormat],
    ] as const)(
      '%s: refused once the field is left, the send blocked, no axe violations',
      async (_kind, extra, typed, message) => {
        const send = ok();
        const wrapper = await mountForm(mock, {
          submit: send,
          fields: [answer(extra as Partial<StorefrontFormField>)],
        });
        const input = wrapper.get('input[name="answer"]');
        await input.setValue(typed);
        await input.trigger('blur');
        await flushPromises();
        expect(input.attributes('aria-invalid')).toBe('true');
        expect(wrapper.text()).toContain(message);

        await submit(wrapper);
        expect(send).not.toHaveBeenCalled();
        expect(await axe(wrapper.element)).toHaveNoViolations();
      }
    );

    it('select: a required one with no answer is refused, the send blocked, no axe violations', async () => {
      const send = ok();
      const options = [
        { value: 'a', label: 'A' },
        { value: 'b', label: 'B' },
      ];
      const wrapper = await mountForm(mock, {
        submit: send,
        fields: [answer({ type: 'select', required: true, options })],
      });
      await submit(wrapper);
      expect(send).not.toHaveBeenCalled();
      expect(wrapper.text()).toContain('Answer is required.');
      expect(await axe(wrapper.element)).toHaveNoViolations();
    });

    it('checkbox: a required box unticked again is refused once left, the send blocked', async () => {
      const send = ok();
      const wrapper = await mountForm(mock, {
        submit: send,
        fields: [answer({ type: 'checkbox', required: true, label: 'I agree' })],
      });
      const box = wrapper.get<HTMLInputElement>('input[type="checkbox"][name="answer"]');
      await box.setValue(true);
      await box.setValue(false);
      await box.trigger('blur');
      await flushPromises();
      expect(wrapper.text()).toContain('Tick the box: I agree');

      await submit(wrapper);
      expect(send).not.toHaveBeenCalled();
      expect(await axe(wrapper.element)).toHaveNoViolations();

      await box.setValue(true);
      await submit(wrapper);
      expect(send).toHaveBeenCalledWith('contact', { values: { answer: true } });
    });

    it.each(['a@b.c', 'jón@dæmi.is', 'anna@hús.is'])(
      'email: sends %s, an address the platform keeps',
      async (address) => {
        const send = ok();
        const wrapper = await mountForm(mock, {
          submit: send,
          fields: [answer({ type: 'email', required: true })],
        });
        await wrapper.get('input[name="answer"]').setValue(address);
        await submit(wrapper);
        expect(send).toHaveBeenCalledWith('contact', { values: { answer: address } });
      }
    );

    it('a valid answer with spaces around it is sent, as the platform trims it', async () => {
      const send = ok();
      const wrapper = await mountForm(mock, {
        submit: send,
        fields: [answer({ type: 'email', required: true, validation: { maxLength: 15 } })],
      });
      await wrapper.get('input[name="answer"]').setValue(' anna@example.is ');
      await submit(wrapper);
      expect(send).toHaveBeenCalledOnce();
    });
  });

  describe('submitting', () => {
    it('sends the values keyed by field id, with the honeypot only when something filled it', async () => {
      const send = ok();
      const wrapper = await mountForm(mock, { submit: send });
      await fillContact(wrapper);
      await submit(wrapper);
      expect(send).toHaveBeenCalledWith('contact', {
        values: {
          name: 'Anna Jónsdóttir',
          email: 'anna@example.is',
          topic: '',
          orderNumber: '',
          message: 'Where is my order, please?',
        },
      });
    });

    it('sends what a bot typed into the honeypot as hp', async () => {
      const send = ok();
      const wrapper = await mountForm(mock, { submit: send });
      await fillContact(wrapper);
      await wrapper.find('input[name="website"]').setValue('http://spam.example');
      await submit(wrapper);
      expect(send).toHaveBeenCalledWith(
        'contact',
        expect.objectContaining({ hp: 'http://spam.example' })
      );
    });

    it('ignores repeat submits while one is in flight', async () => {
      let release!: (result: StorefrontFormSubmitResult) => void;
      const send: Submit = vi.fn(
        () =>
          new Promise<StorefrontFormSubmitResult>((resolve) => {
            release = resolve;
          })
      );
      const wrapper = await mountForm(mock, { submit: send });
      await fillContact(wrapper);
      await wrapper.find('form').trigger('submit');
      await flushPromises();
      expect(send).toHaveBeenCalledOnce();
      await wrapper.find('form').trigger('submit');
      await flushPromises();
      expect(send).toHaveBeenCalledOnce();
      release({ ok: true, pending: false });
      await flushPromises();
      expect(wrapper.find('form').exists()).toBe(false);
    });

    it('a pending (double opt-in) success tells the visitor to check their inbox', async () => {
      const wrapper = await mountForm(
        { ...mock, preset: 'inline', formKey: 'newsletter' },
        { submit: ok(true) }
      );
      await wrapper.find('input[name="email"]').setValue('anna@example.is');
      await submit(wrapper);
      const status = wrapper.get('[role="status"][tabindex="-1"]');
      expect(status.text()).toContain(enUS.form.successTitlePending);
      expect(status.text()).toContain('Check your inbox to confirm your subscription.');
    });

    it('the block’s own success title wins over the default', async () => {
      const wrapper = await mountForm(
        { ...mock, successTitle: 'Message received' },
        { submit: ok() }
      );
      await fillContact(wrapper);
      await submit(wrapper);
      expect(wrapper.get('[role="status"]').text()).toContain('Message received');
    });

    it('offers another message after a success and focuses the first field', async () => {
      const wrapper = await mountForm(mock, { submit: ok() });
      await fillContact(wrapper);
      await submit(wrapper);
      await wrapper.get('[role="status"] button').trigger('click');
      await flushPromises();
      expect(wrapper.find('form').exists()).toBe(true);
      expect(wrapper.get('input[name="name"]').element).toHaveProperty('value', '');
      expect(document.activeElement).toBe(wrapper.get('input[name="name"]').element);
    });
  });

  describe('redirect', () => {
    it('sends the visitor to the merchant’s redirect instead of showing the panel', async () => {
      const assign = vi.fn();
      vi.stubGlobal('location', { ...window.location, assign });
      const wrapper = await mountForm(mock, { submit: ok(), successRedirect: '/thank-you' });
      await fillContact(wrapper);
      await submit(wrapper);
      expect(assign).toHaveBeenCalledWith('/thank-you');
    });

    it('never follows an executable redirect, and shows the confirmation instead', async () => {
      const assign = vi.fn();
      vi.stubGlobal('location', { ...window.location, assign });
      const wrapper = await mountForm(mock, {
        submit: ok(),
        successRedirect: 'javascript:alert(1)',
      });
      await fillContact(wrapper);
      await submit(wrapper);
      expect(assign).not.toHaveBeenCalled();
      expect(wrapper.get('[role="status"]').text()).toContain(enUS.form.successTitle);
    });
  });

  describe('turnstile', () => {
    it('loads nothing third-party when the form has no site key', async () => {
      await mountForm(mock);
      expect(document.head.querySelector('script[src*="turnstile"]')).toBeNull();
    });

    it('renders the widget under the fields and refuses to send before the check is passed', async () => {
      let callback: ((token: string) => void) | undefined;
      const render = vi.fn((_el: HTMLElement, options: { callback: (token: string) => void }) => {
        callback = options.callback;
        return 'widget-1';
      });
      const reset = vi.fn();
      (window as unknown as { turnstile: unknown }).turnstile = { render, reset, remove: vi.fn() };
      const send = ok();
      const wrapper = await mountForm(mock, {
        submit: send,
        turnstileSiteKey: '1x00000000000000000000AA',
      });
      await flushPromises();

      expect(render).toHaveBeenCalledWith(
        expect.any(HTMLElement),
        expect.objectContaining({ sitekey: '1x00000000000000000000AA' })
      );
      await fillContact(wrapper);
      await submit(wrapper);
      expect(send).not.toHaveBeenCalled();
      expect(wrapper.get('[role="alert"]').text()).toContain(enUS.form.turnstileRequired);

      callback?.('token-123');
      await flushPromises();
      await submit(wrapper);
      expect(send).toHaveBeenCalledWith(
        'contact',
        expect.objectContaining({ turnstileToken: 'token-123' })
      );
    });

    it('resets the single-use token after a refusal', async () => {
      let callback: ((token: string) => void) | undefined;
      const reset = vi.fn();
      (window as unknown as { turnstile: unknown }).turnstile = {
        render: (_el: HTMLElement, options: { callback: (token: string) => void }) => {
          callback = options.callback;
          return 'w';
        },
        reset,
        remove: vi.fn(),
      };
      const send: Submit = vi.fn(async () => ({
        ok: false as const,
        reason: 'unavailable' as const,
      }));
      const wrapper = await mountForm(mock, { submit: send, turnstileSiteKey: 'key' });
      await flushPromises();
      callback?.('t1');
      await fillContact(wrapper);
      await submit(wrapper);
      expect(reset).toHaveBeenCalledOnce();
    });
  });

  describe('editing', () => {
    it('is empty-safe: a block with no form key renders without crashing', async () => {
      const wrapper = await mountForm({ preset: 'default', formKey: '', heading: 'Hello' });
      expect(wrapper.find('form').exists()).toBe(false);
    });
  });
});

describe('a form the build could not read', () => {
  it('is loading on the server and in the first paint, so the page hydrates as it was written', async () => {
    const storefront = (pending: boolean) => {
      const base = createDemoStorefront();
      const read = { data: ref(null), pending: ref(pending), error: ref(null), refresh: vi.fn() };
      return { ...base, forms: { ...base.forms, definition: () => read } };
    };
    const entry = { id: 'f1', data: bare };
    const html = await renderBlockHtml(Block, entry, { [STOREFRONT_KEY]: storefront(false) });
    expect(html).toContain(enUS.form.loading);
    const run = hydrateBlock(Block, entry, html, { [STOREFRONT_KEY]: storefront(true) });
    expect(hydrationWarnings(run)).toEqual([]);
    run.unmount();
  });
});
