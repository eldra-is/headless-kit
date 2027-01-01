import { normalizeThemeDesignTokens } from '@eldrajs/theme-core';
import { ORG_ID, startMockGateway } from './mockGateway';
import { startContentGateway } from './previewParity';
import { PARITY_PATHS } from './previewParityContent';
import type { LookGateway } from './templateLook';

/**
 * What the two versions `templateLook.ts` compares are drawn with: the preview parity gate's content,
 * whose front page has every block of the starter.
 */
export const LOOK_PATHS: readonly string[] = PARITY_PATHS;

export async function startLookGateway(): Promise<LookGateway> {
  const upstream = await startMockGateway();
  const gateway = await startContentGateway(upstream.url);
  gateway.published = 'next';
  return {
    url: gateway.url,
    orgId: ORG_ID,
    serve({ tokens, messages }) {
      gateway.designTokens = normalizeThemeDesignTokens(
        tokens as Parameters<typeof normalizeThemeDesignTokens>[0]
      ) as unknown as Record<string, unknown>;
      gateway.themeMessageOverrides = messages?.locales ?? {};
    },
    async close() {
      await gateway.close();
      await upstream.close();
    },
  };
}
