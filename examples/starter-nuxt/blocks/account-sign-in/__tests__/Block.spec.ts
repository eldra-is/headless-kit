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

describe('account-sign-in', () => {
  it('links a signed-out visitor to the platform sign-in, coming back to returnTo', async () => {
    const { wrapper } = await mountAccountBlock(Block, mock, { account: 'signed-out' });

    expect(wrapper.find('h1').text()).toBe('Sign in');
    const signIn = wrapper.findAll('a').find((link) => link.text() === enUS.account.signIn);
    expect(signIn?.attributes('href')).toBe('/_eldra/account/login?returnTo=%2Faccount');
    const register = wrapper
      .findAll('a')
      .find((link) => link.text() === enUS.account.createAccount);
    expect(register?.attributes('href')).toBe('/register');
  });

  it('takes a returnTo from the query, but only a path on this site', async () => {
    const own = await mountAccountBlock(Block, mock, {
      account: 'signed-out',
      filters: { returnTo: ['/account-orders'] },
    });
    expect(own.wrapper.html()).toContain('returnTo=%2Faccount-orders');

    const foreign = await mountAccountBlock(Block, mock, {
      account: 'signed-out',
      filters: { returnTo: ['https://evil.example/'] },
    });
    expect(foreign.wrapper.html()).toContain('returnTo=%2F"');
  });

  it('says who is signed in, with a way to the account and a sign-out', async () => {
    const assign = vi.fn();
    vi.stubGlobal('location', { ...window.location, assign, pathname: '/sign-in', search: '' });
    const { wrapper } = await mountAccountBlock(Block, mock);

    expect(wrapper.text()).toContain('Signed in as Avery Lindqvist.');
    expect(wrapper.find('a[href="/account"]').exists()).toBe(true);
    const signOut = wrapper.findAll('button').find((button) => button.text() === 'Sign out');
    await signOut!.trigger('click');
    await settle();
    expect(assign).toHaveBeenCalledWith('/');
  });

  it('says signing in is unavailable where this host cannot sign anyone in', async () => {
    const { wrapper } = await mountAccountBlock(Block, mock, { account: 'unavailable' });

    expect(wrapper.text()).toContain(enUS.account.unavailableTitle);
    expect(wrapper.find('a[href^="/_eldra/account/login"]').exists()).toBe(false);
  });

  it('hides the register link when the shop only invites', async () => {
    const { wrapper } = await mountAccountBlock(
      Block,
      { ...mock, showRegisterLink: false },
      { account: 'signed-out' }
    );
    expect(wrapper.find('a[href="/register"]').exists()).toBe(false);
  });

  it('falls back to its own copy with no data at all', async () => {
    const { wrapper } = await mountAccountBlock(Block, {}, { account: 'signed-out' });
    expect(wrapper.find('h1').text()).toBe(enUS.account.signInBlock.title);
    expect(wrapper.text()).toContain(enUS.account.signInBlock.text);
  });

  it('has no axe violations signed out, signed in and unavailable', async () => {
    for (const account of ['signed-out', 'consumer', 'unavailable'] as const) {
      const { wrapper } = await mountAccountBlock(Block, mock, { account });
      expect(await axe(wrapper.element)).toHaveNoViolations();
      wrapper.unmount();
    }
  });

  describe('keyboard', () => {
    it('reaches the sign-in link, then the register link, as real links', async () => {
      const { wrapper } = await mountAccountBlock(Block, mock, { account: 'signed-out' });
      const focusables = [...wrapper.element.querySelectorAll<HTMLElement>('a[href], button')];
      expect(focusables.map((element) => element.textContent?.trim())).toEqual([
        enUS.account.signIn,
        enUS.account.createAccount,
      ]);
      focusables[0]!.focus();
      expect(document.activeElement).toBe(focusables[0]);
    });

    it('signed in, Tab goes to the account link and then the sign-out button', async () => {
      const { wrapper } = await mountAccountBlock(Block, mock);
      const focusables = [...wrapper.element.querySelectorAll<HTMLElement>('a[href], button')];
      expect(focusables.map((element) => element.tagName)).toEqual(['A', 'BUTTON']);
      expect((focusables[1] as HTMLButtonElement).type).toBe('button');
    });
  });
});
