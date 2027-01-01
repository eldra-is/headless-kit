import { useI18n } from 'vue-i18n';

/** A platform enum word (`PENDING_PAYMENT`) as the camelCase key theme texts allow (`pendingPayment`). */
export function enumKey(value: string): string {
  const [first = '', ...rest] = value.toLowerCase().split('_');
  return first + rest.map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join('');
}

/**
 * An order's status word (`PAID`, `SHIPPED`, a sales order's `OPEN`) in the page's language. A word
 * the theme has no text for is shown as the platform sent it, in sentence case, rather than as a
 * message key: a new status must never print `account.status.x`.
 */
export function useOrderStatusLabel(): (status: string) => string {
  const { t, te } = useI18n();
  return (status) => {
    const key = `account.status.${enumKey(status)}`;
    if (te(key)) return t(key);
    const words = status.toLowerCase().replace(/_/g, ' ');
    return words.charAt(0).toUpperCase() + words.slice(1);
  };
}

/** Where an order was placed (`ONLINE_STORE`, `POS`, `ON_ACCOUNT`), or `''` for a channel the theme has no text for. */
export function useOrderChannelLabel(): (channel: string) => string {
  const { t, te } = useI18n();
  return (channel) => {
    const key = `account.orders.channel.${enumKey(channel)}`;
    return te(key) ? t(key) : '';
  };
}

/** How an order is delivered (`HOME`, `PICKUP_POINT`), or the word itself for a kind the theme has no text for. */
export function useDeliveryKindLabel(): (kind: string) => string {
  const { t, te } = useI18n();
  return (kind) => {
    const key = `account.order.deliveryKind.${enumKey(kind)}`;
    return te(key) ? t(key) : kind;
  };
}
