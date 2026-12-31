import { withCheckoutHandoff } from '@eldrajs/sdk';

/**
 * A signed-in shopper's way into the hosted checkout (docs/my-account.md, "The checkout handoff").
 * The checkout runs on its own host, so the shop's session cookie never reaches it; a single-use
 * code in the checkout link's fragment signs it in as the same customer instead.
 */
export interface CheckoutHandoff {
  /**
   * Whether someone may be signed in: the page knows they are, or does not know yet (the session
   * read has not answered, or failed). Asked synchronously at the click, so a known guest's click is
   * never held back: it stays the plain link it always was.
   */
  signedIn(): boolean;
  /**
   * A handoff code for the cart the checkout link points at, or `null` to go as a guest. Reads the
   * session first when the page does not know it yet.
   */
  code(signal: AbortSignal): Promise<string | null>;
}

/** A handoff that has not answered after this long sends the shopper on as a guest. */
export const CHECKOUT_HANDOFF_TIMEOUT_MS = 5000;

export interface CheckoutLauncherOptions {
  /** The plain checkout link, already through `safeHref`; `null` while there is none. */
  url: () => string | null;
  /** Absent: every shopper is a guest (the demo, a site without customer accounts). */
  handoff?: CheckoutHandoff;
  /** `location.assign` by default. */
  assign?: (url: string) => void;
}

/**
 * The Check out link's click. The link stays a real `<a href>` to the plain checkout URL, so a guest,
 * a middle or modified click and a visitor without JavaScript get exactly that link. Only a plain
 * left click by a signed-in shopper is taken over: it asks for a handoff code and goes to the link
 * with the code added, or to the plain link when there is no code, the call fails or it takes longer
 * than `CHECKOUT_HANDOFF_TIMEOUT_MS`. One handoff at a time: a second click while one is asked for
 * does nothing, rather than following the plain link as a guest.
 *
 * Called with no event (a button that navigates by itself, such as "Remove and check out"), it
 * always navigates, with a code when it can get one. Answers whether it took the navigation over.
 */
export function createCheckoutLauncher(
  options: CheckoutLauncherOptions
): (event?: MouseEvent) => boolean {
  const assign = options.assign ?? ((url: string) => window.location.assign(url));
  let asking = false;

  return (event) => {
    if (event !== undefined && !isPlainLeftClick(event)) return false;
    const url = options.url();
    if (url === null) return false;
    if (asking) {
      event?.preventDefault();
      return true;
    }
    const handoff = options.handoff;
    if (handoff === undefined || !handoff.signedIn()) {
      if (event !== undefined) return false;
      assign(url);
      return true;
    }
    event?.preventDefault();
    asking = true;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timedOut = new Promise<null>((resolve) => {
      timer = setTimeout(() => {
        controller.abort();
        resolve(null);
      }, CHECKOUT_HANDOFF_TIMEOUT_MS);
    });
    const asked = (async () => handoff.code(controller.signal))().catch(() => null);
    void Promise.race([asked, timedOut]).then((code) => {
      clearTimeout(timer);
      asking = false;
      assign(code ? withCheckoutHandoff(url, code) : url);
    });
    return true;
  };
}

function isPlainLeftClick(event: MouseEvent): boolean {
  return (
    !event.defaultPrevented &&
    event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey
  );
}
