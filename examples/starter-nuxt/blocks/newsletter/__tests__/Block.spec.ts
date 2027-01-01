// @vitest-environment jsdom
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axe } from '../../../test/support/axe';
import Block from '../Block.vue';
import mock from '../mock.json';
import preview from '../preview.json';
import { mountOptions } from '../../../test/support/mountBlock';
import { STOREFRONT_KEY } from '../../../app/storefront/types';
import type {
  StorefrontFormSubmitResult as StorefrontAck,
  StorefrontForms,
} from '../../../app/storefront/types';
import { createDemoStorefront } from '../../../app/storefront/demo';
import enUS from '../../../i18n/en-US.json';
import { renderedMessage } from '../../../test/support/i18nText';
import {
  cleanUpTurnstile,
  storefrontWithTurnstile,
  stubTurnstile,
} from '../../../test/support/turnstileForms';

/** Only the fields the block requires (`variant`, `heading`, `consent`) — the "genuinely
 *  minimal" fixture every rebuilt block spec covers alongside the full `mock.json` (see
 *  `blocks/faq/__tests__/Block.spec.ts`'s own `bare` comment). Exercises every fallback default
 *  (field label, placeholder, button label, success title) at once. */
const bare = {
  variant: 'centered',
  heading: 'Letters from the workshop',
  consent: mock.consent,
};

/** A resolvable-on-demand `forms.subscribe`, for the "submitting"/"repeat submits ignored" tests
 *  that need to observe the pending state before it settles (the same shape `cart.spec.ts`'s own
 *  "pending true-during/false-after via a deferred promise" case uses). */
function deferredAck(): { promise: Promise<StorefrontAck>; resolve: (ack: StorefrontAck) => void } {
  let resolve!: (ack: StorefrontAck) => void;
  const promise = new Promise<StorefrontAck>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

function withForms(submit: StorefrontForms['submit']) {
  const base = createDemoStorefront();
  return { ...base, forms: { ...base.forms, submit } };
}

const trackedWrappers: VueWrapper[] = [];
afterEach(() => {
  for (const wrapper of trackedWrappers.splice(0)) wrapper.unmount();
  cleanUpTurnstile();
});

function mountNewsletter(
  data: Record<string, unknown>,
  options: { submit?: StorefrontForms['submit']; turnstile?: boolean } = {}
) {
  const base = mountOptions({ entry: { id: 'e1', data } });
  const wrapper = mount(Block, {
    ...base,
    // Real focus tracking (`document.activeElement`) needs the tree connected to the document —
    // jsdom does not reliably track focus on a detached mount.
    attachTo: document.body,
    global: {
      ...base.global,
      provide: {
        ...base.global.provide,
        ...(options.submit
          ? {
              [STOREFRONT_KEY]: options.turnstile
                ? storefrontWithTurnstile(options.submit)
                : withForms(options.submit),
            }
          : {}),
      },
    },
  });
  trackedWrappers.push(wrapper);
  return wrapper;
}

async function submitValidEmail(
  wrapper: ReturnType<typeof mountNewsletter>,
  email = 'reader@example.com'
) {
  await wrapper.find('input[type="email"]').setValue(email);
  await wrapper.find('form').trigger('submit');
  await flushPromises();
}

describe('newsletter block', () => {
  it('shows the platform consent sentence under the button, tied to it with aria-describedby', async () => {
    const wrapper = mountNewsletter(mock);
    await flushPromises();
    const sentence = wrapper.get('[data-part="consent-sentence"]');
    expect(sentence.text()).toBe(
      'I want to receive the newsletter from Northwind Goods. I can unsubscribe at any time.'
    );
    expect(wrapper.get('button[type="submit"]').attributes('aria-describedby')).toBe(
      sentence.attributes('id')
    );
    expect(await axe(wrapper.element)).toHaveNoViolations();
  });

  describe('accessibility', () => {
    it('renders the full mock.json content with no axe violations', async () => {
      const wrapper = mountNewsletter(mock);
      expect(wrapper.text()).toContain(mock.heading);
      expect(wrapper.text()).toContain(mock.text);
      expect(wrapper.text()).toContain('never shared');
      expect(await axe(wrapper.element)).toHaveNoViolations();
    });

    it('renders the bare, required-fields-only content (every fallback default) with no axe violations', async () => {
      const wrapper = mountNewsletter(bare);
      expect(wrapper.text()).toContain(bare.heading);
      expect(wrapper.text()).toContain(enUS.newsletter.emailLabel);
      expect(wrapper.text()).toContain(enUS.newsletter.subscribe);
      expect(wrapper.find('input[type="email"]').attributes('placeholder')).toBe(
        renderedMessage(enUS.newsletter.emailPlaceholder)
      );
      expect(await axe(wrapper.element)).toHaveNoViolations();
    });

    it.each(['centered', 'split'] as const)(
      'renders the %s variant with no axe violations',
      async (variant) => {
        const wrapper = mountNewsletter({ ...mock, variant });
        expect(await axe(wrapper.element)).toHaveNoViolations();
      }
    );

    it('renders on a primary background with no axe violations', async () => {
      const wrapper = mountNewsletter({ ...mock, sectionBackground: 'primary' });
      expect(await axe(wrapper.element)).toHaveNoViolations();
    });

    it('the required consent checkbox state has no axe violations, unticked and in error', async () => {
      const wrapper = mountNewsletter({ ...mock, requireConsentCheckbox: true });
      expect(await axe(wrapper.element)).toHaveNoViolations();
      await wrapper.find('form').trigger('submit');
      await flushPromises();
      expect(await axe(wrapper.element)).toHaveNoViolations();
    });
  });

  it('the block root is the Section component, a width container for its own @content:/@two-col: breakpoints', () => {
    const wrapper = mountNewsletter(mock);
    const section = wrapper.get('section');
    expect(section.classes()).toContain('eldra:@container');
    expect(section.attributes('aria-labelledby')).toBeTruthy();
  });

  it('defaults sectionBackground to surface when unset', () => {
    const { sectionBackground: _omit, ...withoutBackground } = mock;
    const wrapper = mountNewsletter(withoutBackground);
    const section = wrapper.get('section');
    expect(section.attributes('data-section-bg')).toBe('surface');
  });

  it('the label is visible, tied to the input by for/id, and the placeholder is never the label', () => {
    const wrapper = mountNewsletter(mock);
    const input = wrapper.find('input[type="email"]');
    expect(input.exists()).toBe(true);
    expect(input.attributes('autocomplete')).toBe('email');
    expect(input.attributes('placeholder')).toBe(renderedMessage(enUS.newsletter.emailPlaceholder));

    const id = input.attributes('id');
    expect(id).toBeTruthy();
    const label = wrapper.find(`label[for="${id}"]`);
    expect(label.exists()).toBe(true);
    expect(label.text()).toBe(enUS.newsletter.emailLabel);
    // The placeholder text is a different string from the label — never standing in for it.
    expect(label.text()).not.toBe(input.attributes('placeholder'));
  });

  describe('email validation', () => {
    it('an empty submit sets aria-invalid, shows the message with an icon linked by aria-describedby, and keeps focus in the field', async () => {
      const wrapper = mountNewsletter(mock);
      const input = wrapper.find('input[type="email"]');
      await wrapper.find('form').trigger('submit');
      await flushPromises();

      expect(input.attributes('aria-invalid')).toBe('true');
      expect(wrapper.text()).toContain(renderedMessage(enUS.newsletter.invalidEmail));
      const describedBy = input.attributes('aria-describedby');
      expect(describedBy).toBeTruthy();
      const errorEl = wrapper.find(`#${describedBy}`);
      expect(errorEl.text()).toContain(renderedMessage(enUS.newsletter.invalidEmail));
      expect(errorEl.find('svg').exists()).toBe(true);
      expect(document.activeElement).toBe(input.element);
    });

    it('says the email is wrong once the field is left, sends nothing on submit, with no axe violations', async () => {
      const submit = vi.fn(async () => ({ ok: true as const, pending: false }));
      const wrapper = mountNewsletter(mock, { submit });
      const input = wrapper.find('input[type="email"]');
      await input.setValue('not-an-email');
      await input.trigger('blur');
      await flushPromises();
      expect(input.attributes('aria-invalid')).toBe('true');
      expect(wrapper.text()).toContain(renderedMessage(enUS.newsletter.invalidEmail));

      await wrapper.find('form').trigger('submit');
      await flushPromises();
      expect(submit).not.toHaveBeenCalled();
      expect(await axe(wrapper.element)).toHaveNoViolations();
    });

    it('a malformed (not-an-email) submit sets aria-invalid the same way and keeps focus in the field', async () => {
      const wrapper = mountNewsletter(mock);
      const input = wrapper.find('input[type="email"]');
      await input.setValue('not-an-email');
      await wrapper.find('form').trigger('submit');
      await flushPromises();

      expect(input.attributes('aria-invalid')).toBe('true');
      expect(wrapper.text()).toContain(renderedMessage(enUS.newsletter.invalidEmail));
      expect(document.activeElement).toBe(input.element);
    });

    it('a backend {ok:false, reason:"invalid"} shows the exact same invalid-email message', async () => {
      const wrapper = mountNewsletter(mock, {
        submit: async () => ({ ok: false, reason: 'invalid', errors: {}, form: [] }),
      });
      await submitValidEmail(wrapper);

      const input = wrapper.find('input[type="email"]');
      expect(input.attributes('aria-invalid')).toBe('true');
      expect(wrapper.text()).toContain(renderedMessage(enUS.newsletter.invalidEmail));
      expect(document.activeElement).toBe(input.element);
      expect(wrapper.find('form').exists()).toBe(true);
    });

    it('a backend failure with no reason shows the generic failed message and keeps the form', async () => {
      const wrapper = mountNewsletter(mock, {
        submit: async () => ({ ok: false, reason: 'unavailable' }),
      });
      await submitValidEmail(wrapper);

      const input = wrapper.find('input[type="email"]');
      expect(input.attributes('aria-invalid')).toBe('true');
      expect(wrapper.text()).toContain(enUS.newsletter.failed);
      expect(document.activeElement).toBe(input.element);
      expect(wrapper.find('form').exists()).toBe(true);
    });

    it('after a backend failure, resubmitting the unchanged email reaches the service again and can succeed', async () => {
      const results: StorefrontAck[] = [
        { ok: false, reason: 'unavailable' },
        { ok: true, pending: true },
      ];
      const submit = vi.fn(async () => results.shift() ?? { ok: true as const, pending: true });
      const wrapper = mountNewsletter(mock, { submit });
      await submitValidEmail(wrapper, 'reader@example.com');
      expect(submit).toHaveBeenCalledTimes(1);
      expect(wrapper.find('input[type="email"]').attributes('aria-invalid')).toBe('true');

      // Same value, no edit in between: the form's own invalid gate must not swallow this.
      await wrapper.find('form').trigger('submit');
      await flushPromises();
      await flushPromises();

      expect(submit).toHaveBeenCalledTimes(2);
      expect(submit).toHaveBeenLastCalledWith('newsletter', {
        values: { email: 'reader@example.com' },
      });
      expect(wrapper.find('form').exists()).toBe(false);
      expect(wrapper.find('[role="status"]').text()).toContain(enUS.newsletter.successTitle);
    });
  });

  describe('success', () => {
    it('a role="status" region exists before submission, empty', () => {
      const wrapper = mountNewsletter(mock);
      const status = wrapper.find('[role="status"]');
      expect(status.exists()).toBe(true);
      expect(status.text()).toBe('');
    });

    it('a valid submit calls forms.submit with the form key and the email, replaces the form with the status panel, and moves focus to it', async () => {
      const submit = vi.fn(async () => ({ ok: true, pending: false }) as StorefrontAck);
      const wrapper = mountNewsletter(mock, { submit });
      await submitValidEmail(wrapper, 'reader@example.com');

      expect(submit).toHaveBeenCalledWith('newsletter', {
        values: { email: 'reader@example.com' },
      });
      expect(wrapper.find('form').exists()).toBe(false);

      const status = wrapper.find('[role="status"]');
      expect(status.text()).toContain(enUS.newsletter.successTitle);
      expect(status.text()).toContain(mock.successText);
      expect(status.attributes('tabindex')).toBe('-1');
      expect(document.activeElement).toBe(status.element);
    });

    it('with Turnstile on, renders the widget and honeypot, refuses to send before the check, then sends the token and honeypot', async () => {
      const turnstile = stubTurnstile();
      const submit = vi.fn(async () => ({ ok: true, pending: false }) as StorefrontAck);
      const wrapper = mountNewsletter(mock, { submit, turnstile: true });
      await flushPromises();
      expect(turnstile.render).toHaveBeenCalledOnce();

      await submitValidEmail(wrapper);
      expect(submit).not.toHaveBeenCalled();
      expect(wrapper.text()).toContain(enUS.form.turnstileRequired);

      turnstile.solve('token-1');
      await wrapper.find('input[name="website"]').setValue('bot');
      await wrapper.find('form').trigger('submit');
      await flushPromises();
      expect(submit).toHaveBeenCalledWith('newsletter', {
        values: { email: 'reader@example.com' },
        turnstileToken: 'token-1',
        hp: 'bot',
      });
    });

    it('falls back to the default success title when successTitle is unset', async () => {
      const { successTitle: _omit, ...withoutTitle } = mock;
      const wrapper = mountNewsletter(withoutTitle, {
        submit: async () => ({ ok: true, pending: false }),
      });
      await submitValidEmail(wrapper);
      expect(wrapper.find('[role="status"]').text()).toContain(enUS.newsletter.successTitle);
    });
  });

  describe('submitting state', () => {
    it('aria-busy is true on the submit button while pending, and repeat submits are ignored', async () => {
      const deferred = deferredAck();
      const submit = vi.fn(() => deferred.promise);
      const wrapper = mountNewsletter(mock, { submit });

      await wrapper.find('input[type="email"]').setValue('reader@example.com');
      await wrapper.find('form').trigger('submit');
      await flushPromises();

      const button = wrapper.get('button[type="submit"]');
      expect(button.attributes('aria-busy')).toBe('true');

      // A second submit while still pending must not call submit again.
      await wrapper.find('form').trigger('submit');
      await flushPromises();
      expect(submit).toHaveBeenCalledTimes(1);

      deferred.resolve({ ok: true });
      await flushPromises();
      expect(wrapper.get('[role="status"]').text()).toContain(enUS.newsletter.successTitle);
    });
  });

  describe('required consent checkbox', () => {
    it('is never pre-ticked', () => {
      const wrapper = mountNewsletter({ ...mock, requireConsentCheckbox: true });
      const checkbox = wrapper.find('input[type="checkbox"]');
      expect(checkbox.exists()).toBe(true);
      expect((checkbox.element as HTMLInputElement).checked).toBe(false);
    });

    it('is absent when requireConsentCheckbox is off (the default)', () => {
      const wrapper = mountNewsletter(mock);
      expect(wrapper.find('input[type="checkbox"]').exists()).toBe(false);
    });

    it('blocks submission until ticked, showing its own error and moving focus to it', async () => {
      const submit = vi.fn(async () => ({ ok: true, pending: false }) as StorefrontAck);
      const wrapper = mountNewsletter({ ...mock, requireConsentCheckbox: true }, { submit });

      await wrapper.find('input[type="email"]').setValue('reader@example.com');
      await wrapper.find('form').trigger('submit');
      await flushPromises();

      expect(submit).not.toHaveBeenCalled();
      const checkbox = wrapper.find('input[type="checkbox"]');
      expect(checkbox.attributes('aria-invalid')).toBe('true');
      expect(wrapper.text()).toContain(enUS.newsletter.consentRequired);
      const describedBy = checkbox.attributes('aria-describedby');
      expect(describedBy).toBeTruthy();
      expect(wrapper.find(`#${describedBy}`).text()).toContain(enUS.newsletter.consentRequired);
      expect(document.activeElement).toBe(checkbox.element);

      // Ticking it and submitting again now succeeds.
      await checkbox.setValue(true);
      await wrapper.find('form').trigger('submit');
      await flushPromises();
      expect(submit).toHaveBeenCalledTimes(1);
      expect(wrapper.find('[role="status"]').text()).toContain(enUS.newsletter.successTitle);
    });
  });

  describe('keyboard', () => {
    it('Tab order is input, checkbox, button, then the consent link', () => {
      const wrapper = mountNewsletter({
        ...mock,
        consent: preview.consent,
        requireConsentCheckbox: true,
      });
      const focusables = [
        ...wrapper.element.querySelectorAll<HTMLElement>(
          'input[type="email"], input[type="checkbox"], button[type="submit"], a'
        ),
      ];
      const tags = focusables.map((el) => {
        if (el.tagName === 'INPUT') return (el as HTMLInputElement).type;
        if (el.tagName === 'BUTTON') return (el as HTMLButtonElement).type;
        return el.tagName.toLowerCase();
      });
      expect(tags).toEqual(['email', 'checkbox', 'submit', 'a']);
    });

    it('Enter in the input submits the form', async () => {
      const submit = vi.fn(async () => ({ ok: true, pending: false }) as StorefrontAck);
      const wrapper = mountNewsletter(mock, { submit });
      await wrapper.find('input[type="email"]').setValue('reader@example.com');
      // jsdom does not implement the browser's native "Enter submits the nearest form" default
      // action for a dispatched keydown (the same limitation `faq`'s own accordion suite documents
      // for Enter/Space on a native element) — triggering the form's own `submit` event is the
      // stand-in for that native behaviour, on the same real, unmodified `<form>`.
      await wrapper.find('form').trigger('submit');
      await flushPromises();
      expect(submit).toHaveBeenCalledOnce();
    });

    it('Space toggles the checkbox (native default; a click stands in for it under jsdom)', async () => {
      const wrapper = mountNewsletter({ ...mock, requireConsentCheckbox: true });
      const checkbox = wrapper.find('input[type="checkbox"]');
      expect((checkbox.element as HTMLInputElement).checked).toBe(false);
      await checkbox.setValue(true);
      expect((checkbox.element as HTMLInputElement).checked).toBe(true);
    });
  });

  describe('split variant', () => {
    const band = { ...mock, ...preview };

    it('renders the same field and button as centered', () => {
      const wrapper = mountNewsletter({ ...mock, variant: 'split' });
      expect(wrapper.find('input[type="email"]').exists()).toBe(true);
      expect(wrapper.find('button[type="submit"]').exists()).toBe(true);
      expect(wrapper.text()).toContain(mock.heading);
    });

    it('renders the help panel first, then the sign-up on a primary panel, with no axe violations', async () => {
      const wrapper = mountNewsletter(band);
      const headings = wrapper.findAll('h2').map((h) => h.text());
      expect(headings).toEqual([preview.helpHeading, preview.heading]);
      // The section stays named by the newsletter heading.
      const section = wrapper.get('section');
      expect(wrapper.get(`#${section.attributes('aria-labelledby')}`).text()).toBe(preview.heading);
      // The form sits inside the panel that carries the package's inversion signal.
      const panel = wrapper.get('[data-section="primary"]');
      expect(panel.find('form').exists()).toBe(true);
      expect(panel.text()).toContain(preview.heading);
      expect(await axe(wrapper.element)).toHaveNoViolations();
    });

    it('lists the contact lines: a link where there is one, plain text and a note where not', () => {
      const wrapper = mountNewsletter(band);
      const lines = wrapper.findAll('ul[role="list"] > li');
      expect(lines).toHaveLength(preview.contacts.length);
      expect(lines[0]!.get('a').attributes('href')).toBe('tel:+15550142290');
      expect(lines[1]!.get('a').attributes('href')).toBe('mailto:hello@northwind.example');
      expect(lines[2]!.find('a').exists()).toBe(false);
      expect(lines[2]!.text()).toContain(preview.contacts[2]!.note!);
    });

    it('without a help heading, the heading and text take the left panel and the form the right', () => {
      const wrapper = mountNewsletter({ ...band, helpHeading: '' });
      expect(wrapper.findAll('h2')).toHaveLength(1);
      const panel = wrapper.get('[data-section="primary"]');
      expect(panel.find('form').exists()).toBe(true);
      expect(panel.text()).not.toContain(preview.heading);
    });

    it('shows no help panel in the centered variant, and defaults the split ground to none', () => {
      const centered = mountNewsletter({ ...band, variant: 'centered' });
      expect(centered.text()).not.toContain(preview.helpHeading);
      const { sectionBackground: _omit, ...unset } = band;
      expect(mountNewsletter(unset).get('section').attributes('data-section-bg')).toBe('none');
    });
  });
});
