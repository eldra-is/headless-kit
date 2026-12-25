import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  READ_TIMEOUT_MS,
  readContractVersion,
  type ContractVersionReader,
} from '../src/runtime/contractVersion';

const reader = (request: unknown): ContractVersionReader => ({ request }) as ContractVersionReader;

afterEach(() => {
  vi.useRealTimers();
});

describe('readContractVersion', () => {
  it('answers the version of the document the gateway publishes', async () => {
    const request = vi.fn(async () => ({ openapi: '3.1.0', info: { version: '6.60.0' } }));
    await expect(readContractVersion(reader(request))).resolves.toBe('6.60.0');
    expect(request).toHaveBeenCalledWith(expect.objectContaining({ path: '/public/openapi.json' }));
  });

  it('answers null without a client, on a refusal, and for a document that names no version', async () => {
    await expect(readContractVersion(null)).resolves.toBeNull();
    const refuses = vi.fn().mockRejectedValue(new Error('404'));
    await expect(readContractVersion(reader(refuses))).resolves.toBeNull();
    for (const document of [null, {}, { info: {} }, { info: { version: 6 } }, '<html>']) {
      await expect(readContractVersion(reader(async () => document))).resolves.toBeNull();
    }
  });

  it('does not hold the build for a gateway that never answers', async () => {
    vi.useFakeTimers();
    const hangs = ({ signal }: { signal: AbortSignal }) =>
      new Promise((_resolve, reject) =>
        signal.addEventListener('abort', () => reject(signal.reason))
      );
    const read = readContractVersion(reader(hangs));
    await vi.advanceTimersByTimeAsync(READ_TIMEOUT_MS);
    await expect(read).resolves.toBeNull();
  });
});
