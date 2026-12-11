// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axe } from '../../../test/support/axe';
import { mountAccountBlock, settle } from '../../../test/support/mountAccountBlock';
import Block from '../Block.vue';
import mock from '../mock.json';
import enUS from '../../../i18n/en-US.json';

afterEach(() => {
  document.body.innerHTML = '';
  vi.unstubAllGlobals();
});

function button(wrapper: Awaited<ReturnType<typeof mountAccountBlock>>['wrapper'], text: string) {
  const found = wrapper.findAll('button').find((candidate) => candidate.text() === text);
  if (!found) throw new Error(`no button "${text}"`);
  return found;
}

describe('account-profile', () => {
  it('shows the signed-in person with the account pages and every action', async () => {
    const { wrapper } = await mountAccountBlock(Block, mock);

    expect(wrapper.find('h1').text()).toBe('Your account');
    expect(wrapper.find('nav a[aria-current="page"]').text()).toBe(enUS.account.nav.profile);
    const details = wrapper.find('[data-account-profile]').text();
    expect(details).toContain('Avery Lindqvist');
    expect(details).toContain('avery@example.com');
    expect(details).toContain('+1 503 555 0142');
    for (const label of [
      enUS.account.profile.edit,
      enUS.account.profile.signOut,
      enUS.account.profile.signOutEverywhere,
      enUS.account.profile.deleteButton,
    ]) {
      expect(button(wrapper, label).exists()).toBe(true);
    }
  });

  it('shows no password section to a login that signs in with an emailed code', async () => {
    const { wrapper } = await mountAccountBlock(Block, mock);

    expect(wrapper.find('[data-account-password]').exists()).toBe(false);
    expect(wrapper.text()).not.toContain(enUS.account.profile.passwordTitle);
    expect(wrapper.text()).not.toContain(enUS.account.profile.passwordButton);
  });

  it('shows the password section to a business login, which signs in with a password', async () => {
    const { wrapper } = await mountAccountBlock(Block, mock, { account: 'business' });

    expect(wrapper.find('[data-account-password]').exists()).toBe(true);
    expect(button(wrapper, enUS.account.profile.passwordButton).exists()).toBe(true);
  });

  it('keeps the password section when the platform does not say how the login signs in', async () => {
    const base = await mountAccountBlock(Block, mock);
    const profile = await base.storefront.account.profile();
    base.wrapper.unmount();
    if (!profile.ok) throw new Error('the demo profile did not load');
    const { wrapper } = await mountAccountBlock(Block, mock, {
      override: {
        profile: async () => ({ ok: true, data: { ...profile.data, signInMethod: null } }),
      },
    });

    expect(button(wrapper, enUS.account.profile.passwordButton).exists()).toBe(true);
    expect(await axe(wrapper.element)).toHaveNoViolations();
  });

  it('asks a signed-out visitor to sign in, coming back to this page', async () => {
    vi.stubGlobal('location', { ...window.location, pathname: '/account', search: '' });
    const { wrapper } = await mountAccountBlock(Block, mock, { account: 'signed-out' });

    expect(wrapper.find('[data-account-state="signed-out"]').exists()).toBe(true);
    expect(wrapper.find('a[href^="/_eldra/account/login"]').attributes('href')).toBe(
      '/_eldra/account/login?returnTo=%2Faccount'
    );
    expect(wrapper.find('[data-account-profile]').exists()).toBe(false);
  });

  it('prerenders the loading line, never the person', async () => {
    const { renderToString } = await import('vue/server-renderer');
    const { createSSRApp, h } = await import('vue');
    const { mountOptions } = await import('../../../test/support/mountBlock');
    const options = mountOptions({ entry: { id: 'p', data: mock } });
    const app = createSSRApp({ render: () => h(Block, { entry: { id: 'p', data: mock } }) });
    for (const plugin of options.global.plugins) app.use(plugin as never);
    for (const [key, value] of Object.getOwnPropertySymbols(options.global.provide).map(
      (symbol) => [symbol, options.global.provide[symbol]] as const
    )) {
      app.provide(key, value);
    }
    const html = await renderToString(app);
    expect(html).toContain('data-account-state="loading"');
    expect(html).not.toContain('avery@example.com');
  });

  it('edits the names and phone in place, then announces and returns focus', async () => {
    const updateProfile = vi.fn(async (patch: Record<string, string>) => ({
      ok: true as const,
      data: {
        email: 'avery@example.com',
        firstName: patch.firstName!,
        lastName: patch.lastName!,
        phone: patch.phone!,
        phoneEditable: true,
        signInMethod: 'CODE' as const,
        activeCustomer: null,
        customers: [],
      },
    }));
    const { wrapper } = await mountAccountBlock(Block, mock, { override: { updateProfile } });
    await button(wrapper, enUS.account.profile.edit).trigger('click');
    await settle();
    expect(document.activeElement).toBe(wrapper.find('input[name="firstName"]').element);

    await wrapper.find('input[name="firstName"]').setValue('Ari');
    await wrapper.find('input[name="phone"]').setValue(' 555 0100 ');
    await wrapper.find('form').trigger('submit');
    await settle();

    expect(updateProfile).toHaveBeenCalledWith({
      firstName: 'Ari',
      lastName: 'Lindqvist',
      phone: '555 0100',
    });
    expect(wrapper.text()).toContain('Ari Lindqvist');
    expect(wrapper.text()).toContain(enUS.account.profile.saved);
    expect(document.activeElement?.textContent?.trim()).toBe(enUS.account.profile.edit);
  });

  it('keeps a business login’s phone read-only and says why', async () => {
    const updateProfile = vi.fn(async () => ({ ok: false as const, reason: 'failed' as const }));
    const { wrapper } = await mountAccountBlock(Block, mock, {
      account: 'business',
      override: { updateProfile },
    });
    expect(wrapper.text()).toContain('Buying for Harbor & Pine Interiors');
    await button(wrapper, enUS.account.profile.edit).trigger('click');
    await settle();
    expect(wrapper.find('input[name="phone"]').attributes('readonly')).toBeDefined();
    expect(wrapper.text()).toContain(enUS.account.profile.phoneNotEditable);

    await wrapper.find('form').trigger('submit');
    await settle();
    expect(updateProfile).toHaveBeenCalledWith({ firstName: 'Avery', lastName: 'Lindqvist' });
  });

  it('mails a password link, and says when one went a few minutes ago', async () => {
    const sent = await mountAccountBlock(Block, mock, { account: 'business' });
    await button(sent.wrapper, enUS.account.profile.passwordButton).trigger('click');
    await settle();
    expect(sent.wrapper.text()).toContain('A link is on its way to avery@example.com.');

    const tooSoon = await mountAccountBlock(Block, mock, {
      account: 'business',
      override: { requestPasswordMail: async () => ({ ok: false, reason: 'too-soon' }) },
    });
    await button(tooSoon.wrapper, enUS.account.profile.passwordButton).trigger('click');
    await settle();
    expect(tooSoon.wrapper.text()).toContain(enUS.account.profile.passwordTooSoon);
  });

  it('signs out here or everywhere, then goes home', async () => {
    const assign = vi.fn();
    vi.stubGlobal('location', { ...window.location, assign, pathname: '/account', search: '' });
    const signOutEverywhere = vi.fn(async () => ({ ok: true as const, data: null }));
    const { wrapper } = await mountAccountBlock(Block, mock, { override: { signOutEverywhere } });

    await button(wrapper, enUS.account.profile.signOutEverywhere).trigger('click');
    await settle();
    expect(signOutEverywhere).toHaveBeenCalledOnce();
    expect(assign).toHaveBeenCalledWith('/');
  });

  it('deletes the account only after the confirmation', async () => {
    const assign = vi.fn();
    vi.stubGlobal('location', { ...window.location, assign, pathname: '/account', search: '' });
    const deleteAccount = vi.fn(async () => ({ ok: true as const, data: null }));
    const { wrapper } = await mountAccountBlock(Block, mock, { override: { deleteAccount } });

    await button(wrapper, enUS.account.profile.deleteButton).trigger('click');
    await settle();
    expect(deleteAccount).not.toHaveBeenCalled();
    const dialog = wrapper.find('dialog');
    expect(dialog.attributes('open')).toBeDefined();
    expect(dialog.text()).toContain(enUS.account.profile.deleteConfirmTitle);

    await wrapper.find('[data-account-delete-confirm]').trigger('click');
    await settle();
    expect(deleteAccount).toHaveBeenCalledOnce();
    expect(assign).toHaveBeenCalledWith('/');
  });

  it('says why a business login cannot delete itself', async () => {
    const { wrapper } = await mountAccountBlock(Block, mock, { account: 'business' });
    await button(wrapper, enUS.account.profile.deleteButton).trigger('click');
    await settle();
    await wrapper.find('[data-account-delete-confirm]').trigger('click');
    await settle();
    expect(wrapper.find('[role="alert"]').text()).toBe(enUS.account.profile.deleteBusiness);
  });

  it('leaves delete out when the author turns it off', async () => {
    const { wrapper } = await mountAccountBlock(Block, { ...mock, showDelete: false });
    expect(wrapper.text()).not.toContain(enUS.account.profile.deleteText);
  });

  it('shows an editor hint in the page builder, where nobody is signed in', async () => {
    const { wrapper } = await mountAccountBlock(Block, mock, {
      account: 'unavailable',
      editing: true,
    });
    expect(wrapper.text()).toContain(enUS.account.editorHintLabel);
    expect(wrapper.find('[data-account-state="unavailable"]').exists()).toBe(true);
  });

  it('has no axe violations in each state', async () => {
    for (const account of ['consumer', 'business', 'signed-out', 'unavailable'] as const) {
      const { wrapper } = await mountAccountBlock(Block, mock, { account });
      expect(await axe(wrapper.element)).toHaveNoViolations();
      wrapper.unmount();
    }
    const editing = await mountAccountBlock(Block, mock);
    await button(editing.wrapper, enUS.account.profile.edit).trigger('click');
    await settle();
    expect(await axe(editing.wrapper.element)).toHaveNoViolations();
  });

  describe('keyboard', () => {
    it('Escape cancels the delete confirmation without deleting', async () => {
      const deleteAccount = vi.fn();
      const { wrapper } = await mountAccountBlock(Block, mock, { override: { deleteAccount } });
      await button(wrapper, enUS.account.profile.deleteButton).trigger('click');
      await settle();
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await settle();
      expect(wrapper.find('dialog').attributes('open')).toBeUndefined();
      expect(deleteAccount).not.toHaveBeenCalled();
    });

    it('Cancel in the edit form closes it and puts focus back on Edit details', async () => {
      const { wrapper } = await mountAccountBlock(Block, mock);
      await button(wrapper, enUS.account.profile.edit).trigger('click');
      await settle();
      await button(wrapper, enUS.account.profile.cancel).trigger('click');
      await settle();
      expect(wrapper.find('form').exists()).toBe(false);
      expect(document.activeElement?.textContent?.trim()).toBe(enUS.account.profile.edit);
    });

    it('every action is a native button', async () => {
      const { wrapper } = await mountAccountBlock(Block, mock, { account: 'business' });
      const actions = wrapper.findAll('[data-account-profile] button');
      expect(actions.length).toBeGreaterThanOrEqual(5);
      for (const action of actions) expect(action.attributes('type')).toBe('button');
    });
  });
});
