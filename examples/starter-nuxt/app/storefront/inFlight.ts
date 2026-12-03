/**
 * One request for the same read asked for at once (WS-1718). A product page holds several results
 * over the same product — the product block, the breadcrumbs, the navigation's product, the page's
 * SEO and structured data — and each one reads again when the visitor's currency moves in place,
 * so one switch made the same `GET /products/{slug}` and stock read once per result. During a
 * prerender Nuxt's keyed `useAsyncData` already shares them; this does the same for every read made
 * after that, under the same key.
 *
 * Each caller passes its own signal. A caller that gives up leaves the read to the others, and the
 * read itself is aborted only once every caller has gone; a read that has answered is forgotten, so
 * the next one asks again.
 */
export type InFlightReads = <T>(
  key: string,
  read: (signal: AbortSignal) => Promise<T>,
  signal: AbortSignal
) => Promise<T>;

interface Flight {
  promise: Promise<unknown>;
  callers: number;
  controller: AbortController;
  /** Each caller's abort listener, removed once the read has answered. */
  listeners: Array<() => void>;
}

export function createInFlightReads(): InFlightReads {
  const flights = new Map<string, Flight>();
  return <T>(key: string, read: (signal: AbortSignal) => Promise<T>, signal: AbortSignal) => {
    if (signal.aborted) return read(signal);
    let flight = flights.get(key);
    if (flight === undefined) {
      const controller = new AbortController();
      const promise = read(controller.signal);
      const started: Flight = { promise, callers: 0, controller, listeners: [] };
      // Beside the chain the callers await, so sharing costs them no extra turn.
      const answered = (): void => {
        if (flights.get(key) === started) flights.delete(key);
        for (const remove of started.listeners.splice(0)) remove();
      };
      promise.then(answered, answered);
      flights.set(key, started);
      flight = started;
    }
    const joined = flight;
    joined.callers += 1;
    const leave = (): void => {
      joined.callers -= 1;
      if (joined.callers > 0) return;
      if (flights.get(key) === joined) flights.delete(key);
      joined.controller.abort();
    };
    signal.addEventListener('abort', leave, { once: true });
    joined.listeners.push(() => signal.removeEventListener('abort', leave));
    return joined.promise as Promise<T>;
  };
}
