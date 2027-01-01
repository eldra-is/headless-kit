// Which files of `examples/starter-nuxt` the other themes carry as exact copies. A path ending in `/`
// is everything under that folder. `scripts/sync-theme-shared.mjs` writes them and refuses a drift.
//
// Beside the starter's own files there are two folders here with the same paths: `every/` has files
// every other theme carries and the starter has another version of (its version is tied to its sample
// pages), and `site/` has what a theme without a shop carries in place of the shop's version.
//
// What is not named here is a theme's own: its blocks, pages, texts, tokens, styles, icons, form and
// page seeds, and the demo store its stories and tests show.

/** What every theme needs, shop or not. */
export const EVERY = [
  '.storybook/',
  'app/assets/shared.css',
  'app/components/EldraIcon.vue',
  'app/components/EldraRouterLink.vue',
  'app/components/FormHoneypot.vue',
  'app/components/NotFound.vue',
  'app/components/ui/UiImage.vue',
  'app/composables/iconComponent.ts',
  'app/composables/iconFetcher.ts',
  'app/composables/useBlockData.ts',
  'app/composables/useCurrentPage.ts',
  'app/composables/useEditing.ts',
  'app/composables/useEldraIcon.ts',
  'app/composables/useFormSpam.ts',
  'app/composables/useNotFound.ts',
  'app/composables/usePageArticleLd.ts',
  'app/composables/usePriceTokens.ts',
  'app/composables/usePublishedBlocks.ts',
  'app/composables/useRegionalFormat.ts',
  'app/composables/useRichTextScrollRegions.ts',
  'app/composables/useTurnstile.ts',
  'app/composables/useUiId.ts',
  'app/i18n.d.ts',
  'app/pages/',
  'app/plugins/chunk-reload.client.ts',
  'app/plugins/eldra-i18n.ts',
  'app/plugins/eldra-ui-messages.ts',
  'app/plugins/eldra-validation.ts',
  'app/seeds.ts',
  'app/storefront/commerce.ts',
  'app/storefront/demoForms.ts',
  'app/storefront/formTypes.ts',
  'app/storefront/forms.ts',
  'app/storefront/money.ts',
  'app/utils/',
  'app/virtual-eldra.d.ts',
  'nuxt.config.ts',
  'scripts/generate-stories.mjs',
  'scripts/previewHash.mjs',
  'scripts/previews.mjs',
  'stories/support/demoPages.ts',
  'stories/support/pageBlocks.ts',
  'test/blockRules.spec.ts',
  'test/blocksEmptyData.spec.ts',
  'test/i18n.spec.ts',
  'test/mocks/',
  'test/notFound.spec.ts',
  'test/paragraphs.spec.ts',
  'test/previewsFresh.spec.ts',
  'test/seedLinks.spec.ts',
  'test/seedTranslations.spec.ts',
  'test/seededPages.spec.ts',
  'test/setup.ts',
  'test/support/axe.ts',
  'test/support/deadLinks.ts',
  'test/support/dialog.ts',
  'test/support/i18nText.ts',
  'test/support/looks.ts',
  'test/support/mockGateway.ts',
  'test/support/mountBlock.ts',
  'test/support/mountPage.ts',
  'test/support/pagePixels.ts',
  'test/support/paragraphs.ts',
  'test/support/renderSsr.ts',
  'test/support/staticServer.ts',
  'test/support/templateLook.ts',
  'test/themeIcons.spec.ts',
  'test/tokens.spec.ts',
  'tsconfig.json',
  'tsconfig.storybook.json',
  'vitest-axe.d.ts',
  'vitest.config.ts',
];

/** What a theme with a shop carries too. */
export const SHOP = [
  'app/app.vue',
  'app/components/AccountGate.vue',
  'app/components/AccountNav.vue',
  'app/composables/useAccount.ts',
  'app/composables/useAccountNotices.ts',
  'app/composables/useCartAfterCheckout.ts',
  'app/composables/useCartCodes.ts',
  'app/composables/useCompare.ts',
  'app/composables/useForms.ts',
  'app/composables/useOrderLabels.ts',
  'app/composables/usePageSeo.ts',
  'app/composables/usePageStructuredData.ts',
  'app/composables/useProductRead.ts',
  'app/composables/useQuickAdd.ts',
  'app/composables/useRevalidating.ts',
  'app/composables/useShopStock.ts',
  'app/composables/useShopperCurrency.ts',
  'app/composables/useStorefront.ts',
  'app/composables/useStorefrontFeedback.ts',
  'app/composables/useWishlist.ts',
  'app/plugins/eldra-currency-sentences.server.ts',
  'app/plugins/eldra-storefront.ts',
  'app/storefront/',
  'stories/support/demoProvides.ts',
];

/** Inside a folder above, but each theme's own. */
export const OWN = ['app/storefront/demoData.ts'];

/** Of a block carried from the starter (`carry`), what is still the theme's own. */
export const OWN_OF_A_BLOCK = ['__tests__/', 'mock.json', 'preview.json', 'preview.png'];
