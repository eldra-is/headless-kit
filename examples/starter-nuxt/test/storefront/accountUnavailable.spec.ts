// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import type { Component } from 'vue';
import { axe } from '../support/axe';
import { mountAccountBlock } from '../support/mountAccountBlock';
import SignIn from '../../blocks/account-sign-in/Block.vue';
import signInMock from '../../blocks/account-sign-in/mock.json';
import Register from '../../blocks/account-register/Block.vue';
import registerMock from '../../blocks/account-register/mock.json';
import Profile from '../../blocks/account-profile/Block.vue';
import profileMock from '../../blocks/account-profile/mock.json';
import Orders from '../../blocks/account-orders/Block.vue';
import ordersMock from '../../blocks/account-orders/mock.json';
import Order from '../../blocks/account-order/Block.vue';
import orderMock from '../../blocks/account-order/mock.json';
import Addresses from '../../blocks/account-addresses/Block.vue';
import addressesMock from '../../blocks/account-addresses/mock.json';
import enUS from '../../i18n/en-US.json';
import isIS from '../../i18n/is-IS.json';

/**
 * The account pages are seeded on every site, also on a shop without customer accounts, where
 * `/_eldra/account/session` answers 404 (`no-accounts`), and on a host that signs nobody in at all
 * (`unavailable`: the same-origin API is off, a preview, the page builder). Every account block then
 * says so calmly; none of them shows an error, a retry or a form.
 */
const BLOCKS: Array<[string, Component, Record<string, unknown>]> = [
  ['account-sign-in', SignIn, signInMock],
  ['account-register', Register, registerMock],
  ['account-profile', Profile, profileMock],
  ['account-orders', Orders, ordersMock],
  ['account-order', Order, orderMock],
  ['account-addresses', Addresses, addressesMock],
];

const MESSAGES = { 'en-US': enUS, 'is-IS': isIS } as const;

afterEach(() => {
  document.body.innerHTML = '';
});

describe('account blocks on a shop without customer accounts', () => {
  for (const [apiId, block, mock] of BLOCKS) {
    for (const mode of ['no-accounts', 'unavailable'] as const) {
      for (const locale of ['en-US', 'is-IS'] as const) {
        it(`${apiId} (${mode}, ${locale}) says accounts are not available, calmly`, async () => {
          const { wrapper } = await mountAccountBlock(block, mock, { account: mode, locale });

          const notice = wrapper.find('[data-account-state="unavailable"]');
          expect(notice.exists()).toBe(true);
          expect(notice.text()).toContain(MESSAGES[locale].account.unavailableTitle);
          expect(notice.text()).toContain(MESSAGES[locale].account.unavailableText);
          expect(wrapper.find('[role="alert"]').exists()).toBe(false);
          expect(wrapper.find('[data-account-state="failed"]').exists()).toBe(false);
          expect(wrapper.find('form').exists()).toBe(false);
          // A closed confirmation dialog's own buttons are not on the page.
          const visibleButtons = wrapper
            .findAll('button')
            .filter((button) => button.element.closest('dialog') === null);
          expect(visibleButtons).toHaveLength(0);
          expect(await axe(wrapper.element)).toHaveNoViolations();
        });
      }
    }
  }

  it('words it the same in both locales', () => {
    expect(enUS.account.unavailableTitle).toBe('Accounts are not available on this shop');
    expect(isIS.account.unavailableTitle).toBe('Aðgangar eru ekki í boði í þessari verslun');
  });
});
