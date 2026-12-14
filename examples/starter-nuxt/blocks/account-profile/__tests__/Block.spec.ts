// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axe } from '../../../test/support/axe';
import { mountAccountBlock, settle } from '../../../test/support/mountAccountBlock';
import Block from '../Block.vue';
import mock from '../mock.json';
import enUS from '../../../i18n/en-US.json';
import type { StorefrontAccount } from '../../../app/storefront/account';
import { rememberReauth } from '../../../app/storefront/accountReauth';

afterEach(() => {
  document.body.innerHTML = '';
  window.sessionStorage.clear();
  vi.unstubAllGlobals();
});

const REAUTH = { ok: false, reason: 'reauth', errorId: 'SHOP_REAUTH_REQUIRED' } as const;

function onAccountPage(): ReturnType<typeof vi.fn> {
  const assign = vi.fn();
  vi.stubGlobal('location', { ...window.location, assign, pathname: '/account', search: '' });
  return assign;
}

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
    await wrapper.find('input[type="tel"]').setValue('503 555 0100');
    await wrapper.find('form').trigger('submit');
    await settle();

    expect(updateProfile).toHaveBeenCalledWith({
      firstName: 'Ari',
      lastName: 'Lindqvist',
      phone: '+15035550100',
    });
    expect(wrapper.text()).toContain('+1 503 555 0100');
    expect(wrapper.text()).toContain('Ari Lindqvist');
    expect(wrapper.text()).toContain(enUS.account.profile.saved);
    expect(document.activeElement?.textContent?.trim()).toBe(enUS.account.profile.edit);
  });

  it('refuses a phone number that is not whole, and focuses it', async () => {
    const updateProfile = vi.fn();
    const { wrapper } = await mountAccountBlock(Block, mock, { override: { updateProfile } });
    await button(wrapper, enUS.account.profile.edit).trigger('click');
    await settle();
    await wrapper.find('input[type="tel"]').setValue('555');
    await wrapper.find('form').trigger('submit');
    await settle();
    expect(wrapper.text()).toContain(enUS.account.profile.phoneInvalid);
    expect(document.activeElement).toBe(wrapper.find('input[type="tel"]').element);
    expect(updateProfile).not.toHaveBeenCalled();
  });

  it('says a name is needed once the emptied field is left, saves nothing, with no axe violations', async () => {
    const updateProfile = vi.fn();
    const { wrapper } = await mountAccountBlock(Block, mock, { override: { updateProfile } });
    await button(wrapper, enUS.account.profile.edit).trigger('click');
    await settle();
    const first = wrapper.find('input[name="firstName"]');
    await first.setValue('');
    await first.trigger('blur');
    await settle();
    expect(first.attributes('aria-invalid')).toBe('true');
    expect(wrapper.text()).toContain(enUS.account.profile.firstNameRequired);

    await wrapper.find('form').trigger('submit');
    await settle();
    expect(updateProfile).not.toHaveBeenCalled();
    expect(await axe(wrapper.element)).toHaveNoViolations();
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
    expect(wrapper.find('input[type="tel"]').attributes('readonly')).toBeDefined();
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

  describe('saved cards', () => {
    const cardsOf = (wrapper: Awaited<ReturnType<typeof mountAccountBlock>>['wrapper']) =>
      wrapper.findAll('[data-account-card]').map((card) => card.text());
    const cardDialog = (wrapper: Awaited<ReturnType<typeof mountAccountBlock>>['wrapper']) =>
      wrapper
        .findAll('dialog')
        .find((dialog) => dialog.find('[data-account-card-remove-confirm]').exists())!;

    it('lists each card by brand, last four and expiry', async () => {
      const { wrapper } = await mountAccountBlock(Block, mock);

      expect(wrapper.find('[data-account-cards] h2').text()).toBe(enUS.account.cards.title);
      expect(cardsOf(wrapper)).toEqual([
        'Visa ending in 4242Expires 03/2029Remove',
        'Mastercard ending in 5100Expires 11/2027Remove',
      ]);
      expect(button(wrapper, enUS.account.cards.removeShort).attributes('aria-label')).toBe(
        'Remove Visa ending in 4242'
      );
    });

    it('says Card for an unknown brand and leaves out what the provider did not send', async () => {
      const { wrapper } = await mountAccountBlock(Block, mock, {
        override: {
          cards: async () => ({
            ok: true,
            data: [
              { id: 'c-1', brand: '', last4: '', expiryMonth: 0, expiryYear: 0 },
              { id: 'c-2', brand: '', last4: '0004', expiryMonth: 0, expiryYear: 2030 },
              // A provider's own code is not a brand the platform names: never shown raw.
              { id: 'c-3', brand: 'VI', last4: '1111', expiryMonth: 0, expiryYear: 0 },
            ],
          }),
        },
      });

      expect(cardsOf(wrapper)).toEqual([
        'CardRemove',
        'Card ending in 0004Remove',
        'Card ending in 1111Remove',
      ]);
    });

    it('says how a card gets saved when there are none', async () => {
      const { wrapper } = await mountAccountBlock(Block, mock, {
        override: { cards: async () => ({ ok: true, data: [] }) },
      });

      expect(wrapper.find('[data-account-cards-empty]').text()).toBe(enUS.account.cards.empty);
      expect(wrapper.find('[data-account-card]').exists()).toBe(false);
    });

    it('leaves the section out where the shop lists no saved cards', async () => {
      for (const reason of ['unavailable', 'not-found'] as const) {
        const { wrapper } = await mountAccountBlock(Block, mock, {
          override: { cards: async () => ({ ok: false, reason }) },
        });
        expect(wrapper.find('[data-account-profile]').exists(), reason).toBe(true);
        expect(wrapper.find('[data-account-cards]').exists(), reason).toBe(false);
        wrapper.unmount();
      }
    });

    it('offers Try again when the cards could not be read', async () => {
      const cards = vi
        .fn<StorefrontAccount['cards']>()
        .mockResolvedValueOnce({ ok: false, reason: 'failed' })
        .mockResolvedValue({ ok: true, data: [] });
      const { wrapper } = await mountAccountBlock(Block, mock, { override: { cards } });

      expect(wrapper.find('[data-account-cards] [role="alert"]').text()).toBe(
        enUS.account.cards.loadFailed
      );
      await button(wrapper, enUS.account.retry).trigger('click');
      await settle();
      expect(wrapper.find('[data-account-cards-empty]').exists()).toBe(true);
    });

    it('removes a card only after the confirmation, then announces it and moves focus on', async () => {
      const { wrapper, storefront } = await mountAccountBlock(Block, mock);
      const deleteCard = vi.spyOn(storefront.account, 'deleteCard');

      await button(wrapper, enUS.account.cards.removeShort).trigger('click');
      await settle();
      expect(deleteCard).not.toHaveBeenCalled();
      const dialog = cardDialog(wrapper);
      expect(dialog.attributes('open')).toBeDefined();
      expect(dialog.text()).toContain('Remove Visa ending in 4242?');

      await wrapper.find('[data-account-card-remove-confirm]').trigger('click');
      await settle();
      expect(deleteCard).toHaveBeenCalledWith('card-visa');
      expect(cardDialog(wrapper).attributes('open')).toBeUndefined();
      expect(cardsOf(wrapper)).toEqual(['Mastercard ending in 5100Expires 11/2027Remove']);
      expect(wrapper.text()).toContain('Removed Visa ending in 4242.');
      expect(document.activeElement?.getAttribute('aria-label')).toBe(
        'Remove Mastercard ending in 5100'
      );
    });

    it('keeps a card the provider did not remove and says to try again', async () => {
      const cards = vi.fn<StorefrontAccount['cards']>(async () => ({
        ok: true,
        data: [{ id: 'card-visa', brand: 'VISA', last4: '4242', expiryMonth: 3, expiryYear: 2029 }],
      }));
      const { wrapper } = await mountAccountBlock(Block, mock, {
        override: {
          cards,
          deleteCard: async () => ({
            ok: false,
            reason: 'unavailable',
            errorId: 'PAYMENT_SAVED_CARD_PROVIDER_UNAVAILABLE',
          }),
        },
      });
      const remove = button(wrapper, enUS.account.cards.removeShort);
      await remove.trigger('click');
      await settle();
      await wrapper.find('[data-account-card-remove-confirm]').trigger('click');
      await settle();

      expect(wrapper.find('[data-account-cards] [role="alert"]').text()).toBe(
        enUS.account.cards.providerUnavailable
      );
      expect(cardsOf(wrapper)).toHaveLength(1);
      expect(wrapper.find('[data-account-cards]').exists()).toBe(true);
      expect(cards).toHaveBeenCalledOnce();
    });

    it('reads the list again when the card was already gone', async () => {
      const cards = vi
        .fn<StorefrontAccount['cards']>()
        .mockResolvedValueOnce({
          ok: true,
          data: [
            { id: 'card-visa', brand: 'VISA', last4: '4242', expiryMonth: 3, expiryYear: 2029 },
          ],
        })
        .mockResolvedValue({ ok: true, data: [] });
      const { wrapper } = await mountAccountBlock(Block, mock, {
        override: {
          cards,
          deleteCard: async () => ({
            ok: false,
            reason: 'not-found',
            errorId: 'PAYMENT_SAVED_CARD_NOT_FOUND',
          }),
        },
      });
      await button(wrapper, enUS.account.cards.removeShort).trigger('click');
      await settle();
      await wrapper.find('[data-account-card-remove-confirm]').trigger('click');
      await settle();

      expect(cards).toHaveBeenCalledTimes(2);
      expect(wrapper.find('[data-account-cards-empty]').exists()).toBe(true);
      expect(wrapper.text()).toContain(enUS.account.cards.gone);
      expect(wrapper.find('[data-account-cards] [role="alert"]').exists()).toBe(false);
    });

    it('has no axe violations with cards, with none, and with the confirmation open', async () => {
      const listed = await mountAccountBlock(Block, mock);
      expect(await axe(listed.wrapper.element)).toHaveNoViolations();
      await button(listed.wrapper, enUS.account.cards.removeShort).trigger('click');
      await settle();
      expect(await axe(listed.wrapper.element)).toHaveNoViolations();
      listed.wrapper.unmount();

      const empty = await mountAccountBlock(Block, mock, {
        override: { cards: async () => ({ ok: true, data: [] }) },
      });
      expect(await axe(empty.wrapper.element)).toHaveNoViolations();
      empty.wrapper.unmount();

      const failed = await mountAccountBlock(Block, mock, {
        override: { cards: async () => ({ ok: false, reason: 'failed' }) },
      });
      expect(await axe(failed.wrapper.element)).toHaveNoViolations();
    });

    it('Escape cancels the removal and puts focus back on its Remove button', async () => {
      const { wrapper, storefront } = await mountAccountBlock(Block, mock);
      const deleteCard = vi.spyOn(storefront.account, 'deleteCard');
      const remove = button(wrapper, enUS.account.cards.removeShort);
      (remove.element as HTMLElement).focus();
      await remove.trigger('click');
      await settle();

      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await settle();

      expect(cardDialog(wrapper).attributes('open')).toBeUndefined();
      expect(deleteCard).not.toHaveBeenCalled();
      expect(document.activeElement).toBe(remove.element);
      expect(cardsOf(wrapper)).toHaveLength(2);
    });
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

  describe('a fresh sign-in', () => {
    const deleteDialog = (wrapper: Awaited<ReturnType<typeof mountAccountBlock>>['wrapper']) =>
      wrapper
        .findAll('dialog')
        .find((dialog) => dialog.find('[data-account-delete-confirm]').exists())!;
    const cardDialog = (wrapper: Awaited<ReturnType<typeof mountAccountBlock>>['wrapper']) =>
      wrapper
        .findAll('dialog')
        .find((dialog) => dialog.find('[data-account-card-remove-confirm]').exists())!;

    it('sends the person to sign in again to delete, still signed in', async () => {
      const assign = onAccountPage();
      const deleteAccount = vi.fn(async () => REAUTH);
      const { wrapper, storefront } = await mountAccountBlock(Block, mock, {
        override: { deleteAccount },
      });

      await button(wrapper, enUS.account.profile.deleteButton).trigger('click');
      await settle();
      await wrapper.find('[data-account-delete-confirm]').trigger('click');
      await settle();

      expect(assign).toHaveBeenCalledWith('/_eldra/account/login?returnTo=%2Faccount&reauth=1');
      expect(storefront.account.session.value?.signedIn).toBe(true);
      expect(wrapper.find('[role="alert"]').exists()).toBe(false);
      expect(deleteDialog(wrapper).attributes('open')).toBeDefined();
      expect(JSON.parse(window.sessionStorage.getItem('eldra-account-reauth')!)).toMatchObject({
        action: 'delete-account',
        path: '/account',
      });
    });

    it('offers the deletion again on the way back, saying why they signed in', async () => {
      const assign = onAccountPage();
      rememberReauth('/account', { action: 'delete-account' });
      const deleteAccount = vi.fn(async () => ({ ok: true as const, data: null }));
      const { wrapper } = await mountAccountBlock(Block, mock, { override: { deleteAccount } });

      const dialog = deleteDialog(wrapper);
      expect(dialog.attributes('open')).toBeDefined();
      expect(dialog.find('[data-account-reauth-note]').text()).toBe(enUS.account.reauth.note);
      expect(deleteAccount).not.toHaveBeenCalled();
      expect(window.sessionStorage.getItem('eldra-account-reauth')).toBeNull();
      expect(await axe(wrapper.element)).toHaveNoViolations();

      await wrapper.find('[data-account-delete-confirm]').trigger('click');
      await settle();
      expect(deleteAccount).toHaveBeenCalledOnce();
      expect(assign).toHaveBeenCalledWith('/');
    });

    it('says so, rather than sign in again, when refused right after coming back', async () => {
      const assign = onAccountPage();
      rememberReauth('/account', { action: 'delete-account' });
      const { wrapper } = await mountAccountBlock(Block, mock, {
        override: { deleteAccount: async () => REAUTH },
      });

      await wrapper.find('[data-account-delete-confirm]').trigger('click');
      await settle();

      expect(assign).not.toHaveBeenCalled();
      expect(deleteDialog(wrapper).attributes('open')).toBeUndefined();
      expect(wrapper.find('[role="alert"]').text()).toBe(enUS.account.reauth.failed);
    });

    it('offers nothing for a kept action of another page or older than a fresh sign-in counts', async () => {
      onAccountPage();
      rememberReauth('/account-addresses', { action: 'delete-account' });
      const other = await mountAccountBlock(Block, mock);
      expect(deleteDialog(other.wrapper).attributes('open')).toBeUndefined();
      other.wrapper.unmount();

      rememberReauth('/account', { action: 'delete-account' }, Date.now() - 16 * 60 * 1000);
      const stale = await mountAccountBlock(Block, mock);
      expect(deleteDialog(stale.wrapper).attributes('open')).toBeUndefined();
      expect(stale.wrapper.find('[data-account-reauth-note]').exists()).toBe(false);
    });

    it('sends the person to sign in again to remove a card, keeping the card', async () => {
      const assign = onAccountPage();
      const deleteCard = vi.fn(async () => REAUTH);
      const { wrapper } = await mountAccountBlock(Block, mock, { override: { deleteCard } });

      await button(wrapper, enUS.account.cards.removeShort).trigger('click');
      await settle();
      await wrapper.find('[data-account-card-remove-confirm]').trigger('click');
      await settle();

      expect(deleteCard).toHaveBeenCalledWith('card-visa');
      expect(assign).toHaveBeenCalledWith('/_eldra/account/login?returnTo=%2Faccount&reauth=1');
      expect(wrapper.findAll('[data-account-card]')).toHaveLength(2);
      expect(wrapper.find('[data-account-cards] [role="alert"]').exists()).toBe(false);
      expect(JSON.parse(window.sessionStorage.getItem('eldra-account-reauth')!)).toMatchObject({
        action: 'remove-card',
        cardId: 'card-visa',
        path: '/account',
      });
    });

    it('offers that card’s removal again on the way back, and removes it once confirmed', async () => {
      onAccountPage();
      rememberReauth('/account', { action: 'remove-card', cardId: 'card-mc' });
      const { wrapper, storefront } = await mountAccountBlock(Block, mock);
      const deleteCard = vi.spyOn(storefront.account, 'deleteCard');

      const dialog = cardDialog(wrapper);
      expect(dialog.attributes('open')).toBeDefined();
      expect(dialog.text()).toContain('Remove Mastercard ending in 5100?');
      expect(dialog.find('[data-account-reauth-note]').text()).toBe(enUS.account.reauth.note);
      expect(await axe(wrapper.element)).toHaveNoViolations();

      await wrapper.find('[data-account-card-remove-confirm]').trigger('click');
      await settle();
      expect(deleteCard).toHaveBeenCalledWith('card-mc');
      expect(wrapper.text()).toContain('Removed Mastercard ending in 5100.');
    });

    it('offers nothing for a card that is no longer saved', async () => {
      onAccountPage();
      rememberReauth('/account', { action: 'remove-card', cardId: 'card-gone' });
      const { wrapper } = await mountAccountBlock(Block, mock);
      expect(cardDialog(wrapper).attributes('open')).toBeUndefined();
      expect(wrapper.findAll('[data-account-card]')).toHaveLength(2);
    });

    it('Escape closes an offered removal and puts focus on that card’s Remove', async () => {
      onAccountPage();
      rememberReauth('/account', { action: 'remove-card', cardId: 'card-mc' });
      const { wrapper, storefront } = await mountAccountBlock(Block, mock);
      const deleteCard = vi.spyOn(storefront.account, 'deleteCard');

      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await settle();

      expect(cardDialog(wrapper).attributes('open')).toBeUndefined();
      expect(deleteCard).not.toHaveBeenCalled();
      expect(document.activeElement?.getAttribute('aria-label')).toBe(
        'Remove Mastercard ending in 5100'
      );
    });

    it('Escape closes an offered deletion and puts focus on Delete account', async () => {
      onAccountPage();
      rememberReauth('/account', { action: 'delete-account' });
      const deleteAccount = vi.fn();
      const { wrapper } = await mountAccountBlock(Block, mock, { override: { deleteAccount } });

      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await settle();

      expect(deleteDialog(wrapper).attributes('open')).toBeUndefined();
      expect(deleteAccount).not.toHaveBeenCalled();
      expect(document.activeElement?.textContent?.trim()).toBe(enUS.account.profile.deleteButton);
    });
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
