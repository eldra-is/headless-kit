// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axe } from '../../../test/support/axe';
import { mountAccountBlock, settle } from '../../../test/support/mountAccountBlock';
import Block from '../Block.vue';
import mock from '../mock.json';
import enUS from '../../../i18n/en-US.json';
import type { AccountOrderKind, AccountOrderPage } from '../../../app/storefront/account';

afterEach(() => {
  document.body.innerHTML = '';
});

function page(items: number, pageNumber = 1, totalPages = 1): AccountOrderPage {
  return {
    items: Array.from({ length: items }, (_, index) => ({
      id: `o-${pageNumber}-${index}`,
      kind: 'ORDER' as const,
      number: String(1000 + index),
      channel: 'ONLINE_STORE',
      placedAt: '2026-10-01T12:00:00Z',
      currency: 'ISK',
      total: 4990,
      status: 'SOMETHING_NEW',
    })),
    page: pageNumber,
    totalPages,
    total: items * totalPages,
  };
}

describe('account-orders', () => {
  it('lists a consumer’s orders newest first, each linking to its own page', async () => {
    const { wrapper } = await mountAccountBlock(Block, mock);

    expect(wrapper.find('h1').text()).toBe('Your orders');
    expect(wrapper.find('nav a[aria-current="page"]').text()).toBe(enUS.account.nav.orders);
    const rows = wrapper.findAll('[data-account-orders] li');
    expect(rows).toHaveLength(3);
    expect(rows[0]!.find('a').text()).toBe('Order 10482');
    expect(rows[0]!.find('a').attributes('href')).toBe('/account-order?id=order-10482');
    expect(rows[0]!.text()).toContain('Shipped');
    expect(rows[0]!.text()).toContain('$244.00');
    expect(rows[1]!.text()).toContain(enUS.account.orders.channel.pos);
    expect(wrapper.find('[role="tablist"]').exists()).toBe(false);
  });

  it('gives a business login a second tab for its orders on account', async () => {
    const { wrapper } = await mountAccountBlock(Block, mock, { account: 'business' });

    const tabs = wrapper.findAll('[role="tab"]');
    expect(tabs.map((tab) => tab.text())).toEqual([
      enUS.account.orders.ordersTab,
      enUS.account.orders.salesOrdersTab,
    ]);
    await tabs[1]!.trigger('click');
    await settle();
    const rows = wrapper.findAll('[data-account-orders] li');
    expect(rows.map((row) => row.find('a').text())).toEqual(['Order 5521', 'Order 5408']);
    expect(rows[0]!.find('a').attributes('href')).toBe(
      '/account-order?id=so-5521&kind=SALES_ORDER'
    );
    expect(rows[0]!.text()).toContain('Open');
  });

  it('shows a status it has no words for as the platform sent it, never as a key', async () => {
    const { wrapper } = await mountAccountBlock(Block, mock, {
      override: { orders: async () => ({ ok: true, data: page(1) }) },
    });
    expect(wrapper.text()).toContain('Something new');
    expect(wrapper.text()).not.toContain('account.status');
  });

  it('pages through the orders', async () => {
    const orders = vi.fn(async (_kind: AccountOrderKind, pageNumber: number) => ({
      ok: true as const,
      data: page(10, pageNumber, 3),
    }));
    const { wrapper } = await mountAccountBlock(Block, mock, { override: { orders } });
    expect(orders).toHaveBeenLastCalledWith('ORDER', 1);
    const next = wrapper.find(
      'nav[aria-label="Order pages"] button[aria-label*="2"], nav[aria-label="Order pages"] a[aria-label*="2"]'
    );
    const target = next.exists()
      ? next
      : wrapper
          .findAll('nav[aria-label="Order pages"] button')
          .find((button) => button.text() === '2')!;
    await target.trigger('click');
    await settle();
    expect(orders).toHaveBeenLastCalledWith('ORDER', 2);
  });

  it('has an empty state with a way to shop', async () => {
    const { wrapper } = await mountAccountBlock(Block, mock, {
      override: { orders: async () => ({ ok: true, data: page(0) }) },
    });
    expect(wrapper.text()).toContain(enUS.account.orders.emptyTitle);
    expect(wrapper.find('a[href="/"]').text()).toBe(enUS.account.orders.shopNow);
  });

  it('offers a retry when the list cannot be read', async () => {
    let fail = true;
    const orders = vi.fn(async () =>
      fail
        ? { ok: false as const, reason: 'failed' as const }
        : { ok: true as const, data: page(2) }
    );
    const { wrapper } = await mountAccountBlock(Block, mock, { override: { orders } });
    expect(wrapper.text()).toContain(enUS.account.orders.loadFailed);
    fail = false;
    await wrapper
      .findAll('button')
      .find((button) => button.text() === enUS.account.retry)!
      .trigger('click');
    await settle();
    expect(wrapper.findAll('[data-account-orders] li')).toHaveLength(2);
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
    const empty = await mountAccountBlock(
      Block,
      {},
      {
        override: { orders: async () => ({ ok: true, data: page(0) }) },
      }
    );
    expect(await axe(empty.wrapper.element)).toHaveNoViolations();
  });

  describe('keyboard', () => {
    it('arrow keys move between the order tabs and load that kind', async () => {
      const orders = vi.fn(async (kind: AccountOrderKind) => ({
        ok: true as const,
        data: { ...page(1), items: page(1).items.map((item) => ({ ...item, kind })) },
      }));
      const { wrapper } = await mountAccountBlock(Block, mock, {
        account: 'business',
        override: { orders },
      });
      const first = wrapper.findAll('[role="tab"]')[0]!;
      (first.element as HTMLElement).focus();
      await first.trigger('keydown', { key: 'ArrowRight' });
      await settle();
      expect(document.activeElement?.textContent?.trim()).toBe(enUS.account.orders.salesOrdersTab);
      expect(orders).toHaveBeenLastCalledWith('SALES_ORDER', 1);
    });

    it('each order is a link reached in list order', async () => {
      const { wrapper } = await mountAccountBlock(Block, mock);
      const links = wrapper.findAll('[data-account-orders] a[href]');
      expect(links.map((link) => link.text())).toEqual([
        'Order 10482',
        'Order 10391',
        'Order 10207',
      ]);
    });
  });
});
