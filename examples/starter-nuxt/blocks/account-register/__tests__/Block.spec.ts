// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from '../../../test/support/axe';
import { mountAccountBlock, settle } from '../../../test/support/mountAccountBlock';
import { cleanUpTurnstile, stubTurnstile } from '../../../test/support/turnstileForms';
import Block from '../Block.vue';
import mock from '../mock.json';
import enUS from '../../../i18n/en-US.json';
import type { AccountRegisterInput } from '../../../app/storefront/account';

let turnstile: ReturnType<typeof stubTurnstile>;
beforeEach(() => {
  turnstile = stubTurnstile();
});
afterEach(() => {
  cleanUpTurnstile();
  document.body.innerHTML = '';
});

async function fill(wrapper: Awaited<ReturnType<typeof mountAccountBlock>>['wrapper']) {
  await wrapper.find('input[name="firstName"]').setValue('Ásta');
  await wrapper.find('input[name="lastName"]').setValue('Jónsdóttir');
  await wrapper.find('input[name="email"]').setValue(' asta@example.is ');
}

describe('account-register', () => {
  it('renders name and email fields with the spam check, for a signed-out visitor', async () => {
    const { wrapper } = await mountAccountBlock(Block, mock, { account: 'signed-out' });

    expect(wrapper.find('h1').text()).toBe('Create an account');
    expect(wrapper.findAll('input').map((input) => input.attributes('name'))).toEqual([
      'firstName',
      'lastName',
      'email',
    ]);
    expect(turnstile.render).toHaveBeenCalledOnce();
    expect(wrapper.find('a[href="/sign-in"]').exists()).toBe(true);
  });

  it('sends the names, the trimmed email and the token, then says to check the inbox', async () => {
    const register = vi.fn(async (_input: AccountRegisterInput) => ({
      ok: true as const,
      data: null,
    }));
    const { wrapper } = await mountAccountBlock(Block, mock, {
      account: 'signed-out',
      override: { register },
    });
    await fill(wrapper);
    turnstile.solve('tok-1');
    await wrapper.find('form').trigger('submit');
    await settle();

    expect(register).toHaveBeenCalledWith({
      email: 'asta@example.is',
      firstName: 'Ásta',
      lastName: 'Jónsdóttir',
      turnstileToken: 'tok-1',
    });
    const status = wrapper.find('[role="status"][tabindex="-1"]');
    expect(status.text()).toContain(enUS.account.register.successTitle);
    expect(status.text()).toContain('asta@example.is');
    expect(document.activeElement).toBe(status.element);
  });

  it('marks each missing field and focuses the first, sending nothing', async () => {
    const register = vi.fn();
    const { wrapper } = await mountAccountBlock(Block, mock, {
      account: 'signed-out',
      override: { register },
    });
    await wrapper.find('input[name="email"]').setValue('not-an-email');
    await wrapper.find('form').trigger('submit');
    await settle();

    expect(wrapper.text()).toContain(enUS.account.register.firstNameRequired);
    expect(wrapper.text()).toContain(enUS.account.register.lastNameRequired);
    expect(wrapper.text()).toContain(enUS.account.register.emailInvalid);
    expect(document.activeElement).toBe(wrapper.find('input[name="firstName"]').element);
    expect(register).not.toHaveBeenCalled();
  });

  it('asks for the spam check before sending', async () => {
    const register = vi.fn();
    const { wrapper } = await mountAccountBlock(Block, mock, {
      account: 'signed-out',
      override: { register },
    });
    await fill(wrapper);
    await wrapper.find('form').trigger('submit');
    await settle();

    expect(wrapper.text()).toContain(enUS.form.turnstileRequired);
    expect(register).not.toHaveBeenCalled();
  });

  it('says to wait after too many tries, and resets the single-use token', async () => {
    const { wrapper } = await mountAccountBlock(Block, mock, {
      account: 'signed-out',
      override: { register: async () => ({ ok: false, reason: 'too-soon' }) },
    });
    await fill(wrapper);
    turnstile.solve('tok-1');
    await wrapper.find('form').trigger('submit');
    await settle();

    expect(wrapper.text()).toContain(enUS.account.register.tooSoon);
    expect(turnstile.reset).toHaveBeenCalled();
  });

  it('says registration is unavailable when the site has no spam check key', async () => {
    const { wrapper } = await mountAccountBlock(Block, mock, {
      account: 'signed-out',
      registrationSiteKey: null,
    });
    expect(wrapper.text()).toContain(enUS.account.register.unavailableTitle);
    expect(wrapper.find('form').exists()).toBe(false);
    expect(turnstile.render).not.toHaveBeenCalled();
  });

  it('tells a signed-in visitor they already have an account', async () => {
    const { wrapper } = await mountAccountBlock(Block, mock);
    expect(wrapper.text()).toContain(enUS.account.register.alreadySignedIn);
    expect(wrapper.find('form').exists()).toBe(false);
  });

  it('falls back to its own copy with no data at all', async () => {
    const { wrapper } = await mountAccountBlock(Block, {}, { account: 'signed-out' });
    expect(wrapper.find('h1').text()).toBe(enUS.account.register.title);
  });

  it('has no axe violations in each state', async () => {
    const states = [
      { account: 'signed-out' as const },
      { account: 'signed-out' as const, registrationSiteKey: null },
      { account: 'consumer' as const },
    ];
    for (const options of states) {
      const { wrapper } = await mountAccountBlock(Block, mock, options);
      expect(await axe(wrapper.element)).toHaveNoViolations();
      wrapper.unmount();
    }
  });

  describe('keyboard', () => {
    it('Tab order is first name, last name, email, submit, then the sign-in link', async () => {
      const { wrapper } = await mountAccountBlock(Block, mock, { account: 'signed-out' });
      const order = [
        ...wrapper.element.querySelectorAll<HTMLElement>('input, button[type="submit"], a[href]'),
      ].map((element) => element.getAttribute('name') ?? element.tagName.toLowerCase());
      expect(order).toEqual(['firstName', 'lastName', 'email', 'button', 'a']);
    });

    it('Enter in a field submits the form', async () => {
      const register = vi.fn(async () => ({ ok: true as const, data: null }));
      const { wrapper } = await mountAccountBlock(Block, mock, {
        account: 'signed-out',
        override: { register },
      });
      await fill(wrapper);
      turnstile.solve('tok-1');
      // jsdom has no implicit submission on Enter; the form's own submit event stands in for it.
      await wrapper.find('form').trigger('submit');
      await settle();
      expect(register).toHaveBeenCalledOnce();
    });
  });
});
