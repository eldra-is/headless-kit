import { describe, expect, it, vi } from 'vitest';
import { createInFlightReads } from '../../app/storefront/inFlight';

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((done, fail) => {
    resolve = done;
    reject = fail;
  });
  return { promise, resolve, reject };
}

describe('createInFlightReads', () => {
  it('shares one read between callers asking for the same key at once', async () => {
    const share = createInFlightReads();
    const answer = deferred<string>();
    const read = vi.fn(() => answer.promise);
    const first = share('a', read, new AbortController().signal);
    const second = share('a', read, new AbortController().signal);
    answer.resolve('x');
    await expect(Promise.all([first, second])).resolves.toEqual(['x', 'x']);
    expect(read).toHaveBeenCalledTimes(1);
  });

  it('reads again once the shared read has answered, and keeps other keys apart', async () => {
    const share = createInFlightReads();
    const read = vi.fn(async () => 'x');
    await share('a', read, new AbortController().signal);
    await share('a', read, new AbortController().signal);
    await share('b', read, new AbortController().signal);
    expect(read).toHaveBeenCalledTimes(3);
  });

  it('aborts the read only once every caller has given up', async () => {
    const share = createInFlightReads();
    let signal: AbortSignal | undefined;
    const answer = deferred<string>();
    const read = (given: AbortSignal): Promise<string> => {
      signal = given;
      return answer.promise;
    };
    const one = new AbortController();
    const two = new AbortController();
    const first = share('a', read, one.signal);
    const second = share('a', read, two.signal);
    one.abort();
    expect(signal?.aborted).toBe(false);
    two.abort();
    expect(signal?.aborted).toBe(true);
    answer.reject(new Error('aborted'));
    await expect(first).rejects.toThrow('aborted');
    await expect(second).rejects.toThrow('aborted');
  });

  it('a caller after an abandoned read starts a fresh one', async () => {
    const share = createInFlightReads();
    const read = vi.fn(() => new Promise<string>(() => {}));
    const gone = new AbortController();
    void share('a', read, gone.signal).catch(() => undefined);
    gone.abort();
    void share('a', read, new AbortController().signal);
    expect(read).toHaveBeenCalledTimes(2);
  });

  it('passes a failure to every caller', async () => {
    const share = createInFlightReads();
    const answer = deferred<string>();
    const first = share('a', () => answer.promise, new AbortController().signal);
    const second = share('a', () => answer.promise, new AbortController().signal);
    answer.reject(new Error('503'));
    await expect(first).rejects.toThrow('503');
    await expect(second).rejects.toThrow('503');
  });
});
