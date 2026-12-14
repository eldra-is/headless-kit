// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axe } from '../../../test/support/axe';
import { mountAccountBlock, settle } from '../../../test/support/mountAccountBlock';
import Block from '../Block.vue';
import mock from '../mock.json';
import AddressesBlock from '../../account-addresses/Block.vue';
import enUS from '../../../i18n/en-US.json';
import isIS from '../../../i18n/is-IS.json';
import {
  DATA_ENTRY_LIMIT,
  DEMO_CONSENT_NOTICE,
  DEMO_DATA_TYPES,
} from '../../../app/storefront/accountDemoData';
import { hasAccountDataTypes } from '../../../app/storefront/account';
import { rememberReauth } from '../../../app/storefront/accountReauth';
import type { DataEntry } from '../../../app/storefront/dataTypes';

afterEach(() => {
  document.body.innerHTML = '';
  window.sessionStorage.clear();
  vi.unstubAllGlobals();
});

type Wrapper = Awaited<ReturnType<typeof mountAccountBlock>>['wrapper'];

const messages = enUS.account.data;
const PRESCRIPTION = DEMO_DATA_TYPES.find((type) => type.key === 'prescription')!;
const ALL_FIELDS = DEMO_DATA_TYPES.find((type) => type.key === 'all-fields')!;

function onDataPage(): ReturnType<typeof vi.fn> {
  const assign = vi.fn();
  vi.stubGlobal('location', { ...window.location, assign, pathname: '/account-data', search: '' });
  return assign;
}

function byLabel(wrapper: Wrapper, label: string) {
  const found = wrapper
    .findAll('button')
    .find((button) => button.attributes('aria-label') === label);
  if (!found) throw new Error(`no button labelled "${label}"`);
  return found;
}

const section = (wrapper: Wrapper, key: string) =>
  wrapper.find(`[data-account-data-type="${key}"]`);
const formDialog = (wrapper: Wrapper) => wrapper.findAll('dialog')[0]!;
const removeDialog = (wrapper: Wrapper) => wrapper.findAll('dialog')[1]!;

/**
 * jsdom runs no key's default action, so this does what a browser does with the key: Enter or Space
 * on a button presses it, Space on a box ticks it, and Enter in a one-line field submits its form.
 */
async function press(target: Element, key: 'Enter' | ' ' | 'Escape'): Promise<void> {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
  target.dispatchEvent(event);
  if (!event.defaultPrevented) {
    if (target instanceof HTMLButtonElement && key !== 'Escape') target.click();
    else if (target instanceof HTMLInputElement && target.type === 'checkbox' && key === ' ') {
      target.click();
    } else if (target instanceof HTMLInputElement && key === 'Enter') target.form?.requestSubmit();
  }
  await settle();
}

async function typeInto(input: Element, text: string): Promise<void> {
  const field = input as HTMLInputElement;
  field.focus();
  field.value = text;
  field.dispatchEvent(new Event('input', { bubbles: true }));
  await settle();
}

describe('account-data', () => {
  it('shows each type kept on accounts as its own section, with its name and help', async () => {
    const { wrapper } = await mountAccountBlock(Block, mock);

    expect(wrapper.find('h1').text()).toBe(messages.title);
    expect(wrapper.find('nav a[aria-current="page"]').text()).toBe(enUS.account.nav.data);
    const sections = wrapper.findAll('[data-account-data-type]');
    expect(sections.map((found) => found.find('h2').text())).toEqual([
      PRESCRIPTION.name,
      ALL_FIELDS.name,
    ]);
    expect(sections[0]!.text()).toContain(PRESCRIPTION.help);
  });

  it('MANY: one card per entry, named by its label, with its values', async () => {
    const { wrapper } = await mountAccountBlock(Block, mock);
    const cards = section(wrapper, 'prescription').findAll('[data-account-data-entry]');
    expect(cards.map((card) => card.find('h3').text())).toEqual([
      'Reading glasses',
      'Distance glasses',
    ]);
    expect(cards[0]!.text()).toContain('Anti-glare coating.');
    expect(cards[0]!.find('[data-data-value="right_sphere"]').text()).toContain('1.25');
    expect(byLabel(wrapper, 'Add Glasses prescription').exists()).toBe(true);
  });

  it('MANY: hides Add once the type holds as many entries as the shop keeps', async () => {
    const full: DataEntry[] = Array.from({ length: DATA_ENTRY_LIMIT.MANY }, (_, index) => ({
      id: `p-${index}`,
      typeKey: 'prescription',
      label: `Pair ${index + 1}`,
      values: { examined: { value: '2026-01-01' } },
      sensitive: ['right_sphere', 'left_sphere', 'pupillary_distance'],
      updatedAt: '2026-01-01T00:00:00Z',
    }));
    const { wrapper } = await mountAccountBlock(Block, mock, {
      override: { dataEntries: async () => ({ ok: true, data: { items: full, revealed: true } }) },
    });
    expect(section(wrapper, 'prescription').findAll('[data-account-data-entry]')).toHaveLength(20);
    expect(section(wrapper, 'prescription').find('[data-account-data-add]').exists()).toBe(false);
  });

  it('ONE: a card with the values and no Add once it has its entry', async () => {
    const { wrapper } = await mountAccountBlock(Block, mock);
    const one = section(wrapper, 'all-fields');
    expect(one.findAll('[data-account-data-entry]')).toHaveLength(1);
    expect(one.find('[data-account-data-add]').exists()).toBe(false);
    expect(one.text()).toContain('NW-2048');
    expect(one.text()).toContain('Living room, Home office');
    expect(byLabel(wrapper, 'Edit All field types').exists()).toBe(true);
    expect(byLabel(wrapper, 'Remove All field types').exists()).toBe(true);
  });

  it('ONE: once its entry is removed, says nothing is saved and offers Add, until one is added', async () => {
    const { wrapper } = await mountAccountBlock(Block, mock);
    await byLabel(wrapper, 'Remove All field types').trigger('click');
    await settle();
    await wrapper.find('[data-account-data-remove-confirm]').trigger('click');
    await settle();
    const one = () => section(wrapper, 'all-fields');
    expect(one().text()).toContain(messages.empty);
    expect(one().findAll('[data-account-data-entry]')).toHaveLength(0);

    await one().find('[data-account-data-add]').trigger('click');
    await settle();
    const dialog = formDialog(wrapper);
    expect(dialog.attributes('open')).toBeDefined();
    expect(dialog.find('input[name="label"]').exists()).toBe(false);
    await dialog.find('[data-data-field="member_code"] input').setValue('AB-1234');
    await dialog.find('[data-data-field="contact_time"] input[value="morning"]').setValue(true);
    await dialog.find('form').trigger('submit');
    await settle();
    expect(formDialog(wrapper).attributes('open')).toBeUndefined();
    expect(one().find('[data-account-data-add]').exists()).toBe(false);
    expect(one().text()).toContain('AB-1234');
    expect(wrapper.text()).toContain(messages.saved);
  });

  it('edits an entry with its own values in the form, and shows the saved ones', async () => {
    const { wrapper } = await mountAccountBlock(Block, mock);
    await byLabel(wrapper, 'Edit Distance glasses').trigger('click');
    await settle();
    const dialog = formDialog(wrapper);
    expect(dialog.find('h2').text()).toBe('Edit Distance glasses');
    expect(dialog.find<HTMLInputElement>('input[name="label"]').element.value).toBe(
      'Distance glasses'
    );
    await dialog.find('[data-data-field="notes"] textarea').setValue('Thin frames.');
    await dialog.find('form').trigger('submit');
    await settle();
    const card = section(wrapper, 'prescription').findAll('[data-account-data-entry]')[1]!;
    expect(card.text()).toContain('Thin frames.');
  });

  it('shows the platform’s refusal of a value under its field', async () => {
    const { wrapper } = await mountAccountBlock(Block, mock, {
      override: {
        saveDataEntry: async () => ({
          ok: false,
          reason: 'invalid',
          errorId: 'DATA_TYPE_VALUES_INVALID',
          fields: { notes: 'TOO_LONG' },
        }),
      },
    });
    await byLabel(wrapper, 'Edit Distance glasses').trigger('click');
    await settle();
    await formDialog(wrapper).find('[data-data-field="notes"] textarea').setValue('Thin.');
    await formDialog(wrapper).find('form').trigger('submit');
    await settle();
    expect(formDialog(wrapper).attributes('open')).toBeDefined();
    expect(formDialog(wrapper).find('[data-data-field="notes"] [data-part="error"]').text()).toBe(
      'Use at most 200 characters.'
    );
    expect(await axe(wrapper.element)).toHaveNoViolations();
  });

  it('says so when the shop keeps no more entries of the type', async () => {
    const { wrapper } = await mountAccountBlock(Block, mock, {
      override: {
        saveDataEntry: async () => ({
          ok: false,
          reason: 'conflict',
          errorId: 'DATA_ENTRY_LIMIT_REACHED',
          limit: 2,
        }),
      },
    });
    await byLabel(wrapper, 'Add Glasses prescription').trigger('click');
    await settle();
    const dialog = formDialog(wrapper);
    await typeInto(dialog.find('input[name="label"]').element, 'Spare');
    await typeInto(dialog.find('input[name="field-right_sphere"]').element, '1');
    const examined = dialog.find('[data-data-field="examined"] input:not([type="hidden"])');
    await typeInto(examined.element, '2026-12-01');
    await press(examined.element, 'Enter');
    await dialog.find('[data-data-consent] input[type="checkbox"]').setValue(true);
    await dialog.find('form').trigger('submit');
    await settle();
    expect(formDialog(wrapper).text()).toContain(messages.limit);
    await press(
      formDialog(wrapper)
        .findAll('button')
        .find((b) => b.text() === messages.cancel)!.element,
      'Enter'
    );
    expect(section(wrapper, 'prescription').find('[data-account-data-add]').exists()).toBe(false);
  });

  it('unticks the box for a new notice, keeps what was typed, and saves only once ticked again', async () => {
    const NEW_NOTICE = {
      version: 'demo-2',
      text: 'Northwind Goods keeps this until you remove it.',
    };
    const saves: unknown[] = [];
    const { wrapper } = await mountAccountBlock(Block, mock, {
      override: {
        saveDataEntry: async (_id, _typeKey, input) => {
          saves.push(input);
          return saves.length === 1
            ? { ok: false, reason: 'conflict', errorId: 'DATA_ENTRY_CONSENT_CHANGED' }
            : { ok: false, reason: 'conflict', errorId: 'DATA_ENTRY_LIMIT_REACHED' };
        },
        dataConsentNotice: async () => ({
          ok: true,
          data: saves.length === 0 ? DEMO_CONSENT_NOTICE : NEW_NOTICE,
        }),
      },
    });
    await byLabel(wrapper, 'Add Glasses prescription').trigger('click');
    await settle();
    const dialog = formDialog(wrapper);
    await typeInto(dialog.find('input[name="label"]').element, 'Spare');
    await typeInto(dialog.find('input[name="field-right_sphere"]').element, '1');
    const examined = dialog.find('[data-data-field="examined"] input:not([type="hidden"])');
    await typeInto(examined.element, '2026-12-01');
    await press(examined.element, 'Enter');
    await dialog.find('[data-data-consent] input[type="checkbox"]').setValue(true);
    await dialog.find('form').trigger('submit');
    await settle();
    expect(saves).toHaveLength(1);

    const box = () =>
      formDialog(wrapper).find<HTMLInputElement>('[data-data-consent] input[type="checkbox"]');
    expect(formDialog(wrapper).text()).toContain(messages.consentChanged);
    expect(formDialog(wrapper).find('[data-data-consent]').text()).toContain(NEW_NOTICE.text);
    expect(box().element.checked).toBe(false);
    expect(formDialog(wrapper).find<HTMLInputElement>('input[name="label"]').element.value).toBe(
      'Spare'
    );
    expect(
      formDialog(wrapper).find<HTMLInputElement>('input[name="field-right_sphere"]').element.value
    ).toBe('1');

    await formDialog(wrapper).find('form').trigger('submit');
    await settle();
    expect(saves).toHaveLength(1);
    expect(formDialog(wrapper).find('[data-data-consent] [data-part="error"]').text()).toBe(
      messages.consentRequired
    );

    await box().setValue(true);
    await formDialog(wrapper).find('form').trigger('submit');
    await settle();
    expect(saves).toHaveLength(2);
    expect(saves[1]).toMatchObject({ label: 'Spare', consent: { noticeVersion: 'demo-2' } });
  });

  it('removes an entry only after the confirmation', async () => {
    const { wrapper } = await mountAccountBlock(Block, mock);
    await byLabel(wrapper, 'Remove Reading glasses').trigger('click');
    await settle();
    expect(removeDialog(wrapper).text()).toContain('Remove Reading glasses?');
    expect(section(wrapper, 'prescription').findAll('[data-account-data-entry]')).toHaveLength(2);
    await wrapper.find('[data-account-data-remove-confirm]').trigger('click');
    await settle();
    expect(section(wrapper, 'prescription').findAll('[data-account-data-entry]')).toHaveLength(1);
    expect(wrapper.text()).toContain('Removed Reading glasses.');
  });

  describe('private details after an old sign-in', () => {
    it('says why they are hidden, with a way to sign in again', async () => {
      const assign = onDataPage();
      const { wrapper } = await mountAccountBlock(Block, mock, { accountDataRevealed: false });
      const note = wrapper.find('[data-account-data-reveal]');
      expect(note.text()).toContain(messages.signInAgain);
      const card = section(wrapper, 'prescription').findAll('[data-account-data-entry]')[0]!;
      expect(card.find('[data-data-value="right_sphere"]').text()).toContain(messages.hiddenValue);

      await note.find('button').trigger('click');
      expect(assign).toHaveBeenCalledWith(
        '/_eldra/account/login?returnTo=%2Faccount-data&reauth=1'
      );
      expect(JSON.parse(window.sessionStorage.getItem('eldra-account-reauth')!)).toMatchObject({
        action: 'edit-private-data',
        path: '/account-data',
      });
    });

    it('says why they signed in on the way back, and does not loop if still hidden', async () => {
      const assign = onDataPage();
      rememberReauth('/account-data', { action: 'edit-private-data' });
      const { wrapper } = await mountAccountBlock(Block, mock, { accountDataRevealed: false });
      expect(wrapper.find('[data-account-reauth-note]').text()).toBe(enUS.account.reauth.note);
      await wrapper.find('[data-account-data-reveal] button').trigger('click');
      await settle();
      expect(assign).not.toHaveBeenCalled();
      expect(wrapper.find('[role="alert"]').text()).toBe(enUS.account.reauth.failed);
    });

    it('offers no Add for a type whose required field is private, and says why', async () => {
      const { wrapper } = await mountAccountBlock(Block, mock, { accountDataRevealed: false });
      const prescription = section(wrapper, 'prescription');
      expect(prescription.find('[data-account-data-add]').exists()).toBe(false);
      expect(prescription.find('[data-account-data-add-needs-reveal]').text()).toBe(
        messages.addNeedsSignIn
      );
      // A type with no required private field can still be added to.
      const allFields = section(wrapper, 'all-fields');
      expect(allFields.find('[data-account-data-add-needs-reveal]').exists()).toBe(false);
      expect(await axe(wrapper.element)).toHaveNoViolations();
    });

    it('sends only the field changed in an edit, never a hidden private value', async () => {
      const saveDataEntry = vi.fn(async () => ({
        ok: false as const,
        reason: 'failed' as const,
      }));
      const { wrapper } = await mountAccountBlock(Block, mock, {
        accountDataRevealed: false,
        override: { saveDataEntry },
      });
      await byLabel(wrapper, 'Edit Reading glasses').trigger('click');
      await settle();
      await formDialog(wrapper).find('[data-data-field="notes"] textarea').setValue('Thin.');
      await formDialog(wrapper).find('form').trigger('submit');
      await settle();
      expect(saveDataEntry).toHaveBeenCalledOnce();
      const [, , input] = saveDataEntry.mock.calls[0] as unknown as [
        string,
        string,
        { values: Record<string, unknown> },
      ];
      expect(input.values).toEqual({ notes: 'Thin.' });
    });

    it('has no axe violations with the note on the way back from signing in', async () => {
      onDataPage();
      rememberReauth('/account-data', { action: 'edit-private-data' });
      const { wrapper } = await mountAccountBlock(Block, mock, { accountDataRevealed: false });
      expect(wrapper.find('[data-account-reauth-note]').exists()).toBe(true);
      expect(await axe(wrapper.element)).toHaveNoViolations();
    });

    it('sends the person to sign in again when a save needs it', async () => {
      const assign = onDataPage();
      const { wrapper } = await mountAccountBlock(Block, mock, {
        override: {
          saveDataEntry: async () => ({
            ok: false,
            reason: 'reauth',
            errorId: 'SHOP_REAUTH_REQUIRED',
          }),
        },
      });
      await byLabel(wrapper, 'Edit Distance glasses').trigger('click');
      await settle();
      await formDialog(wrapper).find('[data-data-field="notes"] textarea').setValue('Thin.');
      await formDialog(wrapper).find('form').trigger('submit');
      await settle();
      expect(assign).toHaveBeenCalledWith(
        '/_eldra/account/login?returnTo=%2Faccount-data&reauth=1'
      );
    });
  });

  describe('a company’s buyer', () => {
    it('reads the company’s details without the controls, and says who keeps them', async () => {
      const { wrapper } = await mountAccountBlock(Block, mock, { account: 'business' });
      expect(wrapper.text()).toContain(messages.adminOnly);
      expect(wrapper.findAll('[data-account-data-entry]').length).toBeGreaterThan(0);
      expect(wrapper.find('[data-account-data-add]').exists()).toBe(false);
      expect(wrapper.findAll('[data-account-data-entry] button')).toHaveLength(0);
    });

    it('turns read-only when a save is refused for not being an admin', async () => {
      const { wrapper } = await mountAccountBlock(Block, mock, {
        override: {
          saveDataEntry: async () => ({
            ok: false,
            reason: 'forbidden',
            errorId: 'ACCOUNT_ADMIN_REQUIRED',
          }),
        },
      });
      await byLabel(wrapper, 'Edit Distance glasses').trigger('click');
      await settle();
      await formDialog(wrapper).find('[data-data-field="notes"] textarea').setValue('Thin.');
      await formDialog(wrapper).find('form').trigger('submit');
      await settle();
      expect(formDialog(wrapper).attributes('open')).toBeUndefined();
      expect(wrapper.text()).toContain(messages.adminOnly);
      expect(wrapper.find('[data-account-data-add]').exists()).toBe(false);
      // The Edit that opened the form is gone: focus goes to the type's heading, not the page.
      expect(document.activeElement).toBe(section(wrapper, 'prescription').find('h2').element);
    });

    it('moves focus to the type’s heading when a removal is refused for not being an admin', async () => {
      const { wrapper } = await mountAccountBlock(Block, mock, {
        override: {
          removeDataEntry: async () => ({
            ok: false,
            reason: 'forbidden',
            errorId: 'ACCOUNT_ADMIN_REQUIRED',
          }),
        },
      });
      await byLabel(wrapper, 'Remove Reading glasses').trigger('click');
      await settle();
      await wrapper.find('[data-account-data-remove-confirm]').trigger('click');
      await settle();
      expect(wrapper.text()).toContain(messages.adminOnly);
      expect(document.activeElement).toBe(section(wrapper, 'prescription').find('h2').element);
    });
  });

  it('moves focus to the type’s heading when the entry to remove is already gone', async () => {
    const { wrapper } = await mountAccountBlock(Block, mock, {
      override: {
        removeDataEntry: async () => ({
          ok: false,
          reason: 'not-found',
          errorId: 'DATA_ENTRY_NOT_FOUND',
        }),
      },
    });
    await byLabel(wrapper, 'Remove Reading glasses').trigger('click');
    await settle();
    await wrapper.find('[data-account-data-remove-confirm]').trigger('click');
    await settle();
    expect(document.activeElement).toBe(section(wrapper, 'prescription').find('h2').element);
  });

  it('clears a failed removal’s message once a later save succeeds, axe-clean while it shows', async () => {
    const { wrapper } = await mountAccountBlock(Block, mock, {
      override: { removeDataEntry: async () => ({ ok: false, reason: 'failed' }) },
    });
    await byLabel(wrapper, 'Remove Reading glasses').trigger('click');
    await settle();
    await wrapper.find('[data-account-data-remove-confirm]').trigger('click');
    await settle();
    expect(wrapper.find('[role="alert"]').text()).toBe(messages.removeFailed);
    expect(await axe(wrapper.element)).toHaveNoViolations();

    await byLabel(wrapper, 'Edit Distance glasses').trigger('click');
    await settle();
    await formDialog(wrapper).find('[data-data-field="notes"] textarea').setValue('Thin.');
    await formDialog(wrapper).find('form').trigger('submit');
    await settle();
    expect(wrapper.text()).not.toContain(messages.removeFailed);
  });

  it('never leaves the loading line up when the read says signed out', async () => {
    const { wrapper } = await mountAccountBlock(Block, mock, {
      override: { dataEntries: async () => ({ ok: false, reason: 'signed-out' }) },
    });
    await settle();
    expect(wrapper.find('[data-account-data-loading]').exists()).toBe(false);
    expect(wrapper.find('[data-account-data-retry]').exists()).toBe(true);
  });

  describe('nothing to keep', () => {
    it('says so calmly when the shop keeps no saved data', async () => {
      const { wrapper } = await mountAccountBlock(Block, mock, { accountDataTypes: 'disabled' });
      expect(wrapper.find('[data-account-data-nothing]').text()).toContain(messages.nothing);
      expect(wrapper.find('[role="alert"]').exists()).toBe(false);
      expect(wrapper.find('[data-account-data-type]').exists()).toBe(false);
    });

    it('says so when the shop keeps no type on accounts', async () => {
      const { wrapper } = await mountAccountBlock(Block, mock, { accountDataTypes: [] });
      expect(wrapper.find('[data-account-data-nothing]').text()).toContain(messages.nothing);
    });

    it('says so when none of the types the author chose is kept', async () => {
      const { wrapper } = await mountAccountBlock(Block, { types: ['pets'] });
      expect(wrapper.find('[data-account-data-nothing]').exists()).toBe(true);
    });
  });

  it('shows only the types the author chose, in the author’s order', async () => {
    const { wrapper } = await mountAccountBlock(Block, { types: ['all-fields', 'prescription'] });
    expect(wrapper.findAll('[data-account-data-type] h2').map((h) => h.text())).toEqual([
      ALL_FIELDS.name,
      PRESCRIPTION.name,
    ]);
    const only = await mountAccountBlock(Block, { types: ['prescription', ''] });
    expect(only.wrapper.findAll('[data-account-data-type]')).toHaveLength(1);
  });

  it('says it is loading while the details are read', async () => {
    const { wrapper } = await mountAccountBlock(Block, mock, {
      override: { dataEntries: () => new Promise(() => {}) },
    });
    expect(wrapper.find('[data-account-data-loading]').text()).toBe(enUS.account.loading);
    expect(await axe(wrapper.element)).toHaveNoViolations();
  });

  it('offers to try again when the details cannot be read', async () => {
    const dataEntries = vi.fn(async () => ({ ok: false as const, reason: 'failed' as const }));
    const { wrapper } = await mountAccountBlock(Block, mock, { override: { dataEntries } });
    expect(wrapper.text()).toContain(messages.loadFailed);
    expect(await axe(wrapper.element)).toHaveNoViolations();
    await wrapper.find('[data-account-data-retry]').trigger('click');
    await settle();
    expect(dataEntries).toHaveBeenCalledTimes(2);
  });

  it('asks a signed-out visitor to sign in', async () => {
    const { wrapper } = await mountAccountBlock(Block, mock, { account: 'signed-out' });
    expect(wrapper.find('[data-account-state="signed-out"]').exists()).toBe(true);
  });

  it('writes its heading in Icelandic on an Icelandic page', async () => {
    const { wrapper } = await mountAccountBlock(Block, mock, { locale: 'is-IS' });
    expect(wrapper.find('h1').text()).toBe(isIS.account.data.title);
  });

  it('announces a removal in Icelandic without giving the type a gender', async () => {
    const { wrapper } = await mountAccountBlock(Block, mock, { locale: 'is-IS' });
    await byLabel(wrapper, 'Fjarlægja Reading glasses').trigger('click');
    await settle();
    await wrapper.find('[data-account-data-remove-confirm]').trigger('click');
    await settle();
    expect(wrapper.text()).toContain('Færslan „Reading glasses“ var fjarlægð.');
  });

  it('has no axe violations in each state', async () => {
    const states: Array<Parameters<typeof mountAccountBlock>[2]> = [
      {},
      { account: 'business' },
      { account: 'signed-out' },
      { account: 'unavailable' },
      { accountDataRevealed: false },
      { accountDataTypes: 'disabled' },
    ];
    for (const options of states) {
      const { wrapper } = await mountAccountBlock(Block, mock, options);
      expect(await axe(wrapper.element), JSON.stringify(options)).toHaveNoViolations();
      wrapper.unmount();
      document.body.innerHTML = '';
    }
  });

  it('has no axe violations with the editing dialog and the confirmation open', async () => {
    const { wrapper } = await mountAccountBlock(Block, mock);
    await byLabel(wrapper, 'Add Glasses prescription').trigger('click');
    await settle();
    expect(formDialog(wrapper).find('form').exists()).toBe(true);
    expect(await axe(wrapper.element)).toHaveNoViolations();
    await formDialog(wrapper).find('form').trigger('submit');
    await settle();
    expect(await axe(wrapper.element)).toHaveNoViolations();
    wrapper.unmount();
    document.body.innerHTML = '';

    const again = await mountAccountBlock(Block, mock);
    await byLabel(again.wrapper, 'Remove All field types').trigger('click');
    await settle();
    expect(removeDialog(again.wrapper).attributes('open')).toBeDefined();
    expect(await axe(again.wrapper.element)).toHaveNoViolations();
  });

  describe('keyboard', () => {
    it('adds, edits and removes an entry with the keyboard alone', async () => {
      const { wrapper, storefront } = await mountAccountBlock(Block, mock);
      const save = vi.spyOn(storefront.account, 'saveDataEntry');

      // Add: Enter on Add opens the form and moves focus into it.
      const add = byLabel(wrapper, 'Add Glasses prescription').element;
      add.focus();
      await press(add, 'Enter');
      const dialog = formDialog(wrapper);
      expect(dialog.attributes('open')).toBeDefined();
      expect(dialog.element.contains(document.activeElement)).toBe(true);
      await typeInto(dialog.find('input[name="label"]').element, 'Sunglasses');
      await typeInto(dialog.find('input[name="field-right_sphere"]').element, '-2,25');
      const examined = dialog.find('[data-data-field="examined"] input:not([type="hidden"])');
      await typeInto(examined.element, '2026-12-01');
      await press(examined.element, 'Enter');
      const consent = dialog.find<HTMLInputElement>('[data-data-consent] input[type="checkbox"]');
      consent.element.focus();
      await press(consent.element, ' ');
      expect(consent.element.checked).toBe(true);
      // Enter in a one-line field submits the form.
      const label = dialog.find('input[name="label"]').element;
      label.focus();
      await press(label, 'Enter');

      expect(save).toHaveBeenCalledWith(null, 'prescription', {
        label: 'Sunglasses',
        values: { right_sphere: -2.25, examined: '2026-12-01' },
        consent: { noticeVersion: DEMO_CONSENT_NOTICE.version },
      });
      expect(formDialog(wrapper).attributes('open')).toBeUndefined();
      const cards = () => section(wrapper, 'prescription').findAll('[data-account-data-entry]');
      expect(cards().map((card) => card.find('h3').text())).toEqual([
        'Reading glasses',
        'Distance glasses',
        'Sunglasses',
      ]);
      // Focus lands on the new entry, so the next key acts on it.
      const edit = byLabel(wrapper, 'Edit Sunglasses').element;
      expect(document.activeElement).toBe(edit);

      // Edit: Enter on Edit, a change, Enter to save; focus comes back to Edit.
      await press(edit, 'Enter');
      const notes = formDialog(wrapper).find('[data-data-field="notes"] textarea');
      await typeInto(notes.element, 'Polarised.');
      const name = formDialog(wrapper).find('input[name="label"]').element;
      name.focus();
      await press(name, 'Enter');
      expect(save).toHaveBeenLastCalledWith(expect.any(String), 'prescription', {
        values: { notes: 'Polarised.' },
      });
      expect(cards()[2]!.text()).toContain('Polarised.');
      expect(document.activeElement).toBe(byLabel(wrapper, 'Edit Sunglasses').element);

      // Remove: Enter on Remove, Enter on the confirmation.
      const remove = byLabel(wrapper, 'Remove Sunglasses').element;
      remove.focus();
      await press(remove, 'Enter');
      expect(removeDialog(wrapper).attributes('open')).toBeDefined();
      const confirm = wrapper.find('[data-account-data-remove-confirm]').element;
      confirm.focus();
      await press(confirm, 'Enter');
      expect(cards()).toHaveLength(2);
      expect(wrapper.text()).toContain('Removed Sunglasses.');
      expect(document.activeElement).not.toBe(document.body);
      expect(section(wrapper, 'prescription').element.contains(document.activeElement)).toBe(true);
    });

    it('Escape closes the form and focus returns to the button that opened it', async () => {
      const { wrapper } = await mountAccountBlock(Block, mock);
      const edit = byLabel(wrapper, 'Edit Reading glasses').element;
      edit.focus();
      await press(edit, 'Enter');
      expect(formDialog(wrapper).attributes('open')).toBeDefined();
      await press(document.activeElement ?? document.body, 'Escape');
      expect(formDialog(wrapper).attributes('open')).toBeUndefined();
      expect(document.activeElement).toBe(edit);
    });
  });
});

describe('the account navigation’s Saved details link', () => {
  it('is there on every account page when the shop keeps a type on accounts', async () => {
    const { wrapper } = await mountAccountBlock(AddressesBlock, {});
    const links = wrapper.findAll('nav a').map((link) => link.text());
    expect(links).toContain(enUS.account.nav.data);
    expect(wrapper.find('nav a[href="/account-data"]').exists()).toBe(true);
  });

  it('is not there when the shop keeps none', async () => {
    for (const accountDataTypes of ['disabled', []] as const) {
      const { wrapper } = await mountAccountBlock(AddressesBlock, {}, { accountDataTypes });
      expect(wrapper.findAll('nav a').map((link) => link.text())).not.toContain(
        enUS.account.nav.data
      );
      wrapper.unmount();
    }
  });

  it('keeps only a settled answer: asks again after a passing refusal, never after FEATURE_DISABLED', async () => {
    const passing = vi.fn(async () => ({
      ok: false as const,
      reason: 'unavailable' as const,
      errorId: 'SERVICE_UNAVAILABLE',
    }));
    const account = { dataTypes: passing } as unknown as Parameters<typeof hasAccountDataTypes>[0];
    expect(await hasAccountDataTypes(account)).toBe(false);
    expect(await hasAccountDataTypes(account)).toBe(false);
    expect(passing).toHaveBeenCalledTimes(2);

    const disabled = vi.fn(async () => ({
      ok: false as const,
      reason: 'unavailable' as const,
      errorId: 'FEATURE_DISABLED',
    }));
    const off = { dataTypes: disabled } as unknown as Parameters<typeof hasAccountDataTypes>[0];
    await hasAccountDataTypes(off);
    await hasAccountDataTypes(off);
    expect(disabled).toHaveBeenCalledOnce();
  });

  it('reads the types once per visit', async () => {
    const { storefront } = await mountAccountBlock(AddressesBlock, {});
    const read = vi.spyOn(storefront.account, 'dataTypes');
    const first = await hasAccountDataTypes(storefront.account);
    const second = await hasAccountDataTypes(storefront.account);
    expect([first, second]).toEqual([true, true]);
    expect(read).not.toHaveBeenCalled();
  });
});
