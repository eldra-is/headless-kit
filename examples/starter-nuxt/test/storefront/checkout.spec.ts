// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CHECKOUT_HANDOFF_TIMEOUT_MS,
  createCheckoutLauncher,
  type CheckoutHandoff,
} from '../../app/storefront/checkout';

const URL_WITH_TOKEN = 'https://checkout.eldra.app/checkout/org-1/cart-1?lang=is-IS#t=tok';

function click(init: MouseEventInit = {}): MouseEvent {
  return new MouseEvent('click', { button: 0, cancelable: true, bubbles: true, ...init });
}

function handoff(
  signedIn: boolean,
  code: (signal: AbortSignal) => Promise<string | null> = async () => 'h-abc'
): CheckoutHandoff & { code: ReturnType<typeof vi.fn> } {
  return { signedIn: () => signedIn, code: vi.fn(code) };
}

afterEach(() => {
  vi.useRealTimers();
});

describe('createCheckoutLauncher', () => {
  it('signs a signed-in shopper in: asks for a code, then goes to the link with h=', async () => {
    const assign = vi.fn();
    const source = handoff(true);
    const go = createCheckoutLauncher({ url: () => URL_WITH_TOKEN, handoff: source, assign });
    const event = click();

    expect(go(event)).toBe(true);

    expect(event.defaultPrevented).toBe(true);
    expect(source.code).toHaveBeenCalledTimes(1);
    await vi.waitFor(() => expect(assign).toHaveBeenCalledWith(`${URL_WITH_TOKEN}&h=h-abc`));
  });

  it('leaves a guest’s click to the link itself', () => {
    const assign = vi.fn();
    const source = handoff(false);
    const go = createCheckoutLauncher({ url: () => URL_WITH_TOKEN, handoff: source, assign });
    const event = click();

    expect(go(event)).toBe(false);

    expect(event.defaultPrevented).toBe(false);
    expect(source.code).not.toHaveBeenCalled();
    expect(assign).not.toHaveBeenCalled();
  });

  it('leaves every click to the link where there is no handoff (the demo, no accounts)', () => {
    const assign = vi.fn();
    const go = createCheckoutLauncher({ url: () => URL_WITH_TOKEN, assign });
    const event = click();

    expect(go(event)).toBe(false);
    expect(event.defaultPrevented).toBe(false);
    expect(assign).not.toHaveBeenCalled();
  });

  it('goes to the plain link when there is no code', async () => {
    const assign = vi.fn();
    const go = createCheckoutLauncher({
      url: () => URL_WITH_TOKEN,
      handoff: handoff(true, async () => null),
      assign,
    });

    go(click());

    await vi.waitFor(() => expect(assign).toHaveBeenCalledWith(URL_WITH_TOKEN));
  });

  it('goes to the plain link when the handoff fails, rejecting or throwing', async () => {
    for (const code of [
      async () => Promise.reject(new Error('409 ACCOUNT_HANDOFF_CART_NOT_YOURS')),
      () => {
        throw new Error('no session client');
      },
    ]) {
      const assign = vi.fn();
      const go = createCheckoutLauncher({
        url: () => URL_WITH_TOKEN,
        handoff: handoff(true, code),
        assign,
      });

      go(click());

      await vi.waitFor(() => expect(assign).toHaveBeenCalledWith(URL_WITH_TOKEN));
    }
  });

  it('goes to the plain link when the handoff takes too long, and stops asking', async () => {
    vi.useFakeTimers();
    const assign = vi.fn();
    let signal: AbortSignal | undefined;
    const go = createCheckoutLauncher({
      url: () => URL_WITH_TOKEN,
      handoff: handoff(true, (given) => {
        signal = given;
        return new Promise(() => undefined);
      }),
      assign,
    });

    go(click());
    await vi.advanceTimersByTimeAsync(CHECKOUT_HANDOFF_TIMEOUT_MS);

    expect(assign).toHaveBeenCalledWith(URL_WITH_TOKEN);
    expect(signal?.aborted).toBe(true);
  });

  it('leaves a modified, middle or already handled click to the browser', () => {
    const assign = vi.fn();
    const source = handoff(true);
    const go = createCheckoutLauncher({ url: () => URL_WITH_TOKEN, handoff: source, assign });

    for (const init of [
      { metaKey: true },
      { ctrlKey: true },
      { shiftKey: true },
      { altKey: true },
      { button: 1 },
    ]) {
      const event = click(init);
      expect(go(event)).toBe(false);
      expect(event.defaultPrevented).toBe(false);
    }
    const handled = click();
    handled.preventDefault();
    expect(go(handled)).toBe(false);

    expect(source.code).not.toHaveBeenCalled();
    expect(assign).not.toHaveBeenCalled();
  });

  it('asks once for a double click, and holds the second click rather than going as a guest', async () => {
    const assign = vi.fn();
    let answer: (code: string) => void = () => undefined;
    const source = handoff(
      true,
      () =>
        new Promise((resolve) => {
          answer = resolve;
        })
    );
    const go = createCheckoutLauncher({ url: () => URL_WITH_TOKEN, handoff: source, assign });

    go(click());
    const second = click();
    expect(go(second)).toBe(true);
    expect(second.defaultPrevented).toBe(true);

    answer('h-abc');
    await vi.waitFor(() => expect(assign).toHaveBeenCalledTimes(1));
    expect(source.code).toHaveBeenCalledTimes(1);
    expect(assign).toHaveBeenCalledWith(`${URL_WITH_TOKEN}&h=h-abc`);
  });

  it('navigates by itself when called with no event: signed in with a code, a guest plainly', async () => {
    const signedIn = vi.fn();
    createCheckoutLauncher({
      url: () => URL_WITH_TOKEN,
      handoff: handoff(true),
      assign: signedIn,
    })();
    await vi.waitFor(() => expect(signedIn).toHaveBeenCalledWith(`${URL_WITH_TOKEN}&h=h-abc`));

    const guest = vi.fn();
    createCheckoutLauncher({ url: () => URL_WITH_TOKEN, handoff: handoff(false), assign: guest })();
    expect(guest).toHaveBeenCalledWith(URL_WITH_TOKEN);
  });

  it('does nothing while there is no checkout link', () => {
    const assign = vi.fn();
    const source = handoff(true);
    const go = createCheckoutLauncher({ url: () => null, handoff: source, assign });

    expect(go(click())).toBe(false);
    expect(go()).toBe(false);
    expect(source.code).not.toHaveBeenCalled();
    expect(assign).not.toHaveBeenCalled();
  });
});
