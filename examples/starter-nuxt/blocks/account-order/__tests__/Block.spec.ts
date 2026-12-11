// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axe } from '../../../test/support/axe';
import { mountAccountBlock } from '../../../test/support/mountAccountBlock';
import Block from '../Block.vue';
import mock from '../mock.json';
import enUS from '../../../i18n/en-US.json';
import type { AccountOrderDetail } from '../../../app/storefront/account';

afterEach(() => {
  document.body.innerHTML = '';
});

const ORDER = { filters: { id: ['order-10482'] } };

function detail(overrides: Partial<AccountOrderDetail> = {}): AccountOrderDetail {
  return {
    id: 'o-1',
    kind: 'ORDER',
    number: '77',
    channel: 'ONLINE_STORE',
    placedAt: '2026-10-01',
    currency: 'ISK',
    status: 'PAID',
    lines: [
      {
        id: 'l-1',
        title: 'Ullarpeysa',
        variantLabel: 'M',
        sku: 'UP-M',
        quantity: 1,
        unitPrice: 10000,
        lineTotal: 10000,
        image: null,
      },
    ],
    totals: { subtotal: 10000, discount: 0, shipping: 990, tax: 1935, giftCard: 0, total: 10990 },
    address: ['Ásta Jónsdóttir', 'Laugavegur 1', '101 Reykjavík'],
    delivery: { kind: 'PICKUP_POINT', carrier: 'Dropp', place: 'Kringlan' },
    ...overrides,
  };
}

describe('account-order', () => {
  it('shows the order the query names: items, totals and where it went', async () => {
    const { wrapper } = await mountAccountBlock(Block, mock, ORDER);

    expect(wrapper.find('h1').text()).toBe('Order 10482');
    const body = wrapper.find('[data-account-order]').text();
    expect(body).toContain('Fell crew sweater');
    expect(body).toContain('Oatmeal / M');
    expect(body).toContain('Qty 2');
    expect(body).toContain('Shipped');
    expect(body).toContain('$244.00');
    expect(body).toContain('418 Alder Street');
    expect(body).toContain('Home delivery, UPS, Front door');
    expect(wrapper.find('a[href="/account-orders"]').text()).toContain('All orders');
  });

  it('reads a sales order through its own kind', async () => {
    const order = vi.fn(async (id: string, kind: 'ORDER' | 'SALES_ORDER') => ({
      ok: true as const,
      data: detail({ id, kind, channel: 'ON_ACCOUNT', reference: 'PO-9', status: 'OPEN' }),
    }));
    const { wrapper } = await mountAccountBlock(Block, mock, {
      account: 'business',
      filters: { id: ['so-1'], kind: ['SALES_ORDER'] },
      override: { order },
    });
    expect(order).toHaveBeenCalledWith('so-1', 'SALES_ORDER');
    expect(wrapper.text()).toContain('PO-9');
    expect(wrapper.text()).toContain(enUS.account.orders.channel.onAccount);
  });

  it('says tax was included when the total already holds it', async () => {
    const { wrapper } = await mountAccountBlock(Block, mock, {
      ...ORDER,
      override: { order: async () => ({ ok: true, data: detail() }) },
    });
    expect(wrapper.text()).toMatch(/Including .*1,935.* tax/);
    expect(wrapper.findAll('dt').map((term) => term.text())).not.toContain('Tax');
  });

  it('gives tax its own row when it comes on top', async () => {
    const { wrapper } = await mountAccountBlock(Block, mock, {
      ...ORDER,
      override: {
        order: async () => ({
          ok: true,
          data: detail({
            totals: { subtotal: 100, discount: 0, shipping: 0, tax: 24, giftCard: 0, total: 124 },
          }),
        }),
      },
    });
    expect(wrapper.findAll('dt').map((term) => term.text())).toContain('Tax');
    expect(wrapper.text()).toContain(enUS.account.order.free);
  });

  it('answers another customer’s order as not found', async () => {
    const { wrapper } = await mountAccountBlock(Block, mock, { filters: { id: ['nope'] } });
    expect(wrapper.text()).toContain(enUS.account.order.notFoundTitle);
  });

  it('says no order was chosen when the link names none', async () => {
    const { wrapper } = await mountAccountBlock(Block, mock);
    expect(wrapper.text()).toContain(enUS.account.order.missingTitle);
  });

  it('asks a signed-out visitor to sign in', async () => {
    const { wrapper } = await mountAccountBlock(Block, mock, { ...ORDER, account: 'signed-out' });
    expect(wrapper.find('[data-account-state="signed-out"]').exists()).toBe(true);
  });

  it('has no axe violations in each state', async () => {
    const states = [
      { ...ORDER },
      { filters: { id: ['nope'] } },
      {},
      { ...ORDER, account: 'signed-out' as const },
      { ...ORDER, account: 'unavailable' as const },
    ];
    for (const options of states) {
      const { wrapper } = await mountAccountBlock(Block, mock, options);
      expect(await axe(wrapper.element)).toHaveNoViolations();
      wrapper.unmount();
    }
  });

  describe('keyboard', () => {
    it('the way back to the list is the first stop', async () => {
      const { wrapper } = await mountAccountBlock(Block, {}, ORDER);
      const first = wrapper.element.querySelector<HTMLElement>('a[href], button');
      expect(first?.getAttribute('href')).toBe('/account-orders');
      expect(first?.textContent?.trim()).toBe(enUS.account.order.back);
    });
  });
});
