// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axe } from '../../../test/support/axe';
import { mountAccountBlock, settle } from '../../../test/support/mountAccountBlock';
import Block from '../Block.vue';
import mock from '../mock.json';
import enUS from '../../../i18n/en-US.json';

afterEach(() => {
  document.body.innerHTML = '';
});

type Wrapper = Awaited<ReturnType<typeof mountAccountBlock>>['wrapper'];

function byLabel(wrapper: Wrapper, label: string) {
  const found = wrapper
    .findAll('button')
    .find((button) => button.attributes('aria-label') === label);
  if (!found) throw new Error(`no button labelled "${label}"`);
  return found;
}

describe('account-addresses', () => {
  it('lists the addresses, the default first and marked', async () => {
    const { wrapper } = await mountAccountBlock(Block, mock);

    expect(wrapper.find('h1').text()).toBe('Your addresses');
    expect(wrapper.find('nav a[aria-current="page"]').text()).toBe(enUS.account.nav.addresses);
    const cards = wrapper.findAll('ul[role="list"] > li');
    expect(cards.map((card) => card.find('h2').text())).toEqual(['Home', 'Studio']);
    expect(cards[0]!.text()).toContain(enUS.account.addresses.default);
    expect(cards[0]!.text()).toContain('418 Alder Street');
    expect(cards[0]!.text()).toContain('97205 Portland');
    expect(cards[0]!.text()).not.toContain(enUS.account.addresses.makeDefaultShort);
  });

  it('adds an address from the dialog and announces it', async () => {
    const saveAddress = vi.fn(async (_id: string | null, input: Record<string, unknown>) => ({
      ok: true as const,
      data: { ...input, id: 'new', isDefault: false } as never,
    }));
    const { wrapper } = await mountAccountBlock(Block, mock, { override: { saveAddress } });

    await wrapper.find('[data-account-address-add]').trigger('click');
    await settle();
    const dialog = wrapper.find('dialog');
    expect(dialog.attributes('open')).toBeDefined();
    await dialog.find('input[name="name"]').setValue('Cabin');
    await dialog.find('input[name="addressLine1"]').setValue(' Lakeside 4 ');
    await dialog.find('input[name="city"]').setValue('Akureyri');
    await dialog.find('form').trigger('submit');
    await settle();

    expect(saveAddress).toHaveBeenCalledWith(null, {
      name: 'Cabin',
      addressLine1: 'Lakeside 4',
      addressLine2: '',
      postalCode: '',
      city: 'Akureyri',
      countryCode: 'IS',
      phone: '',
    });
    expect(wrapper.find('dialog').attributes('open')).toBeUndefined();
    expect(wrapper.text()).toContain(enUS.account.addresses.saved);
  });

  it('needs a name, and focuses it', async () => {
    const saveAddress = vi.fn();
    const { wrapper } = await mountAccountBlock(Block, mock, { override: { saveAddress } });
    await wrapper.find('[data-account-address-add]').trigger('click');
    await settle();
    await wrapper.find('dialog form').trigger('submit');
    await settle();
    expect(wrapper.find('dialog').text()).toContain(enUS.account.addresses.nameRequired);
    expect(document.activeElement).toBe(wrapper.find('input[name="name"]').element);
    expect(saveAddress).not.toHaveBeenCalled();
  });

  it('edits an address with its own values in the form', async () => {
    const { wrapper } = await mountAccountBlock(Block, mock);
    await byLabel(wrapper, 'Edit Studio').trigger('click');
    await settle();
    expect((wrapper.find('input[name="name"]').element as HTMLInputElement).value).toBe('Studio');
    expect((wrapper.find('input[name="addressLine1"]').element as HTMLInputElement).value).toBe(
      '22 Water Avenue'
    );
  });

  it('says why the platform refused a save', async () => {
    const { wrapper } = await mountAccountBlock(Block, mock, {
      override: {
        saveAddress: async () => ({
          ok: false,
          reason: 'conflict',
          errorId: 'ACCOUNT_ADDRESS_LIMIT',
        }),
      },
    });
    await wrapper.find('[data-account-address-add]').trigger('click');
    await settle();
    await wrapper.find('input[name="name"]').setValue('One more');
    await wrapper.find('dialog form').trigger('submit');
    await settle();
    expect(wrapper.find('dialog').text()).toContain(enUS.account.addresses.limit);
  });

  it('makes another address the default', async () => {
    const { wrapper } = await mountAccountBlock(Block, mock);
    await byLabel(wrapper, 'Make default: Studio').trigger('click');
    await settle();
    const cards = wrapper.findAll('ul[role="list"] > li');
    expect(cards[0]!.find('h2').text()).toBe('Studio');
    expect(cards[0]!.text()).toContain(enUS.account.addresses.default);
  });

  it('removes an address only after the confirmation', async () => {
    const { wrapper } = await mountAccountBlock(Block, mock);
    await byLabel(wrapper, 'Remove Studio').trigger('click');
    await settle();
    expect(wrapper.findAll('dialog')[1]!.text()).toContain('Remove Studio?');
    await wrapper.find('[data-account-address-remove-confirm]').trigger('click');
    await settle();
    expect(wrapper.findAll('ul[role="list"] > li')).toHaveLength(1);
    expect(wrapper.text()).toContain('Removed Studio.');
  });

  it('shows a company’s buyer the addresses without the controls', async () => {
    const { wrapper } = await mountAccountBlock(Block, mock, { account: 'business' });
    expect(wrapper.text()).toContain(enUS.account.addresses.readOnly);
    expect(wrapper.find('[data-account-address-add]').exists()).toBe(false);
    expect(wrapper.findAll('ul[role="list"] > li button')).toHaveLength(0);
  });

  it('has an empty state', async () => {
    const { wrapper } = await mountAccountBlock(Block, mock, {
      override: { addresses: async () => ({ ok: true, data: [] }) },
    });
    expect(wrapper.text()).toContain(enUS.account.addresses.emptyTitle);
  });

  it('asks a signed-out visitor to sign in', async () => {
    const { wrapper } = await mountAccountBlock(Block, mock, { account: 'signed-out' });
    expect(wrapper.find('[data-account-state="signed-out"]').exists()).toBe(true);
  });

  it('has no axe violations in each state', async () => {
    for (const account of ['consumer', 'business', 'signed-out', 'unavailable'] as const) {
      const { wrapper } = await mountAccountBlock(Block, mock, { account });
      expect(await axe(wrapper.element)).toHaveNoViolations();
      wrapper.unmount();
    }
    const open = await mountAccountBlock(Block, {});
    await open.wrapper.find('[data-account-address-add]').trigger('click');
    await settle();
    expect(await axe(open.wrapper.element)).toHaveNoViolations();
  });

  describe('keyboard', () => {
    it('Escape closes the form and focus returns to Add address', async () => {
      const { wrapper } = await mountAccountBlock(Block, mock);
      const add = wrapper.find('[data-account-address-add]');
      (add.element as HTMLElement).focus();
      await add.trigger('click');
      await settle();
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await settle();
      expect(wrapper.find('dialog').attributes('open')).toBeUndefined();
      expect(document.activeElement).toBe(add.element);
    });

    it('each card’s actions are buttons named for the address', async () => {
      const { wrapper } = await mountAccountBlock(Block, mock);
      const labels = wrapper
        .findAll('ul[role="list"] > li button')
        .map((button) => button.attributes('aria-label'));
      expect(labels).toEqual([
        'Edit Home',
        'Remove Home',
        'Edit Studio',
        'Make default: Studio',
        'Remove Studio',
      ]);
    });
  });
});
