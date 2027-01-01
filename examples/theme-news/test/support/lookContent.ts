import { starterPages } from '../../app/templates';
import { HOME_PAGE_PATH, ORG_ID, PRODUCT_HANDLE, startMockGateway } from './mockGateway';
import { mockSite } from './mockSite';
import type { LookGateway } from './templateLook';

/**
 * The pages `templateLook.ts` draws two versions of this theme at: the front page, every page it seeds
 * and every sample page that is published. They are made from this commit's seeds in both.
 */
export const LOOK_PATHS: readonly string[] = [
  HOME_PAGE_PATH,
  ...starterPages().map(({ page }) => `/${page.slug}`),
  ...mockSite.pages().map(({ slug }) => `/${slug}`),
  ...(mockSite.shop ? [`/products/${PRODUCT_HANDLE}`] : []),
];

export async function startLookGateway(): Promise<LookGateway> {
  const gateway = await startMockGateway();
  // It answers no design tokens and no texts, so each version is drawn with its own.
  return { url: gateway.url, orgId: ORG_ID, serve() {}, close: () => gateway.close() };
}
