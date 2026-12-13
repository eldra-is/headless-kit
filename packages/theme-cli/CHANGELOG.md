# @eldrajs/theme-cli changelog

Hand-maintained: every change a consumer can see gets a line under Unreleased in the same change.
Release-please writes the generated notes from commit messages and does not replace this.

## Unreleased

- The scaffolded starter seeds its four account pages (`/account`, `/account-orders`, `/account-order`, `/account-addresses`) for signed-in visitors (WS-1992), so the site's router sends a signed-out visitor who clicks Account straight to the shop's sign-in and back. `/sign-in` stays for everyone. A seed only creates a page a site does not have, so an existing site sets the audience in the builder's page settings.
- The scaffolded starter's `collection-grid` `filter-bar` is the Filter button and the sort below 64rem, and the filters open in the same drawer the `sidebar` and `drawer-only` variants use, with Show N products and Clear all (WS-1987). The row of chips no longer scrolls sideways on a phone; from 64rem the bar is unchanged.
- The scaffolded starter's seeds no longer write English into fields its blocks translate (WS-1964). My account's heading read "Your account" on an Icelandic site, because the seed wrote the English words into a localized field whose empty value is the theme's own translated text. The account pages' headings, the sign-in sentence, the order page's back link, the cart's and the wishlist's empty states, the grids' sort and filter names, the search groups, the newsletter's labels, the contact form's title, the pricing badge, the size guide link and the video privacy note are now left empty in `blocks/*/mock.json` and `pages/*.page.json`, and a test fails any seed that repeats a string its block translates. The cart's empty state shows its button whenever it has a link, saying "Continue shopping" in the visitor's language when its label is empty. A site seeded before keeps the English it was given until the field is cleared. The `search` block's empty heading now says "Results for “…”" ("Niðurstöður fyrir „…“") in the visitor's language, or the idle title before a query, and is no longer seeded; and the newsletter's consent checkbox and the trust strip's hidden heading no longer name the demo store ("Yes, send me news and offers by email", "Why shop with us").
- **Favourites and the cart follow the account in the scaffolded starter (WS-1913, WS-1912).** Where the site signs anyone in, the storefront reads the session once per page load. Signed in, the wishlist is the account's favourites: at sign-in the browser's list is added to the account (oldest first, stopping at the account's limit, which a toast says once), and the header's count, the hearts and `/wishlist` then read and write the account, a refused save or removal undone with a toast. Signed out, it is the browser's list as before; the account's favourites are not copied into it. At sign-in the account's cart is merged into the cart on screen, or taken up with its token on a device that keeps none; a cart the platform refuses as gone or another customer's is let go, the lines that could not be added are named once in a toast with View cart, and an order waiting for payment changes nothing. Signing out (here, everywhere, or a session that ended) forgets the kept cart, so the next add starts a guest cart. `useStorefront().account` gains `favourites()`, `addFavourite()`, `removeFavourite()` and `mergeCart()`, the wishlist store `source`, `notice`, `signIn()` and `signOut()` and an optional product id on `toggle` and `remove`, and the cart store `swapCart()`, `dropCart()` and `leftOut` (gateway and demo), on `@eldrajs/sdk`'s favourites calls and `client.account.mergeCart()` (contract 6.46.0).
- **Saved cards in the scaffolded starter's My account (WS-1906).** `account-profile` (`/account`) lists the cards the shopper saved on the payment page when paying signed in, each by brand (the platform's card brands from contract 6.46.0; any other value, or none, says Card), last four digits and expiry, and removes one behind a confirmation. A card the payment provider did not remove stays, with a line saying to try again; a card already gone is taken off the list. With none it says that the payment page offers to save a card when paying signed in, and where the shop lists no saved cards the section is left out. `useStorefront().account` gains `cards()` and `deleteCard(id)` (gateway and demo), on `@eldrajs/sdk`'s `client.account.cards()` and `deleteCard()` (contract 6.45.0).
- **My account in the scaffolded starter (WS-1903, WS-1910).** Five blocks, `account-sign-in`, `account-profile`, `account-orders`, `account-order` and `account-addresses`, and five seeded pages for them (`/sign-in`, `/account`, `/account-orders`, `/account-order?id=`, `/account-addresses`). A shopper signs in through the platform's sign-in page, in the page's language: a personal login with a code sent to its email, a business login with its password. There is no register page: where the shop's registration is open, the first sign-in with a code creates the account, which the sign-in block's optional note (`showCreateAccountNote`, off by default) says. A shopper edits their details, asks for a password link (a business login only: the section shows when the account read says `signInMethod: 'PASSWORD'`, or says nothing), signs out here or everywhere, deletes their account, lists and opens their orders and keeps their addresses; a business login also sees its company's sales orders and its addresses read-only when it may not change them. `useStorefront().account` carries it (a gateway implementation and a demo one), and the header's account link, when set, says Sign in or Account by the session. The pages are seeded on every site: where nobody can sign in (the same-origin API off, which is the default for now, a preview, or a shop without customer accounts, whose session route answers 404) every account block says "Accounts are not available on this shop", never an error.
- The scaffolded starter's search sends the page's language on the store's default language too (WS-1843). Without `locale` the gateway searches every language, so a multi-language store's default pages showed other languages' titles. Catalogue reads still send none on the default language, so their keys are unchanged.
- The scaffolded starter asks for Nuxt 4.7.1, Vitest 5.1.2 and `@vitejs/plugin-vue` 6.1.1, so a fresh install gets Vite 8.4.1 with rolldown 1.3 (which Nuxt 4.7.0 refused); its tests run with axe-core 4.14 (WS-1731).
- The scaffolded starter declares `typescript` as a devDependency: its `typecheck:storybook` runs `tsc`, which a fresh install of a copy did not have (WS-1731).
- The scaffolded starter's `collection-grid` names its filter drawer's form after the drawer ("Filter"), so with the sidebar's "Product filters" form also on the page the two are distinct landmarks (axe 4.14 `landmark-unique`, WS-1731).
- `eldra-theme init` from an installed theme-cli (npm, npx) copied nothing and failed on the missing `package.json`: the template's copy filter judged absolute paths, and an installed `template/` always sits under `node_modules`. It now judges each path relative to the template (WS-1731). The scaffolded starter's tests also pass in a copy of it: Vitest processes `@eldrajs/theme-vue` so its `virtual:eldra/*` imports resolve (`virtual:eldra/messages` gets a mock), `.eldra/previews.json` records the `@eldrajs/ui` digest once beside the block hashes so a copy checks the blocks it edits, and the two tests about the kit's template run only in the kit.
- The scaffolded starter no longer reports a hydration mismatch on a page whose router marked a product sold out since the build (WS-1725). The router swaps the amounts' text but only marks state with `data-eldra-state`, so the first client render now takes the live prices from `window.__ELDRA_DATA__` and keeps availability and stock as built; the sold-out card, stock line and Notify me button follow right after hydration, from the same values, with no request.
- The scaffolded starter keeps the `eldra_currency` cookie with the visitor's currency: a cart moved in checkout ("Pay in ISK") made every later page load in the old currency and switch in the browser. Once the page has settled, the cookie and the preference are written to the cart's currency and the right page is loaded once (WS-1718). Several results over the same read (a product page's product, breadcrumbs, header and SEO) share one request when the currency moves in place. The header's product cards are priced in the page's currency, on a currency copy and after a switch (WS-1719).
- **`eldra-theme manifest` (WS-1538).** Writes `.eldra/manifest.json` as `nuxi generate` would emit it, byte for byte, without building and without a gateway call: it loads the theme's `nuxt.config` through the theme's own Nuxt, reads `@eldrajs/theme-nuxt`'s `eldra:theme-options` hook and runs the Vite plugin's own scan. `--out` writes elsewhere. Also exported as `writeThemeManifest`. Needs `@eldrajs/theme-nuxt` with that hook.
- **Live values (WS-1528).** When the site's router has swapped current prices and stock into a prerendered page (`window.__ELDRA_DATA__`), the scaffolded starter hydrates with those values instead of the build's, makes no refresh after mount and shows no refresh spinners; a client navigation reads `/_eldra/live/<path>` beside the page payload, falling back to the refresh when it fails; a tab back from the back/forward cache or hidden for over five minutes asks once more. The chosen currency is also kept in an `eldra_currency` cookie, and a page the router already answered in it is not read again. Without `__ELDRA_DATA__` nothing changes.
- The scaffolded starter passes its seeds to `nuxt.config.ts` and Storybook as functions and reads `pages/*.page.json` afresh on each call, so a running dev server no longer writes the seeds it started with back into `.eldra/manifest.json` when a block file changes.
- The scaffolded starter's `collection-grid` sort called the collection's own order "Featured" ("Í brennidepli"), which says nothing about what it sorts by; it is "Recommended" ("Mælt með"). The catalogue-wide grid (`/products`) no longer offers it: the whole catalogue has no merchant order, and the list answered newest first, so it was "Newest" twice. `/products` now opens on Newest.
- The scaffolded starter's `hero` `card` heading is 2.75rem from 760px (was 3.25rem), so a longer language's words keep it to two lines in the card's 25rem column: Icelandic "Gert í rólegheitum, notað daglega" broke into three.
- The scaffolded starter's `collection-grid` `filter-bar` popovers are plain lists under their chip: the group's own heading row (which repeated the chip and could collapse the popover to nothing) is gone, the panel has the same inset as the header's pickers, and the count sits a step in from the row's end. A value can be ticked by its label, not only its box.
- The scaffolded starter's cart shipping bar puts the amount where the sentence does ("You're 2.100 kr. away from free shipping"); it used to land at the end, because the message was read with its `{amount}` already emptied.
- The scaffolded starter's `collection-grid` `filter-bar` keeps its chips on one line that scrolls sideways below 64rem, with the sort pinned after them as a chip of the same shape; from 64rem it is unchanged.
- The scaffolded starter's product page keeps Add to cart beside the quantity stepper and the heart, and wraps it onto its own line only when its label does not fit, at any width. The heart now sits between the stepper and the button.
- The scaffolded starter's home page seed writes a fixed-amount price: the Ceramics tile reads "Mugs from ⟦price#mugs EUR=2600 ISK=3990 USD=2800⟧, bowls, vases", shown in the shopper's currency.
- The scaffolded starter's header has a language picker beside the currency picker (the strip's end, the menu's foot or the bar), drawn only when the organisation serves more than one locale. Choosing a language opens the same page in it.
- The scaffolded starter's header search is the labelled Search button at every width, opening the search overlay. The "Search the shop" pill and the inline search bar are gone, with their `searchStyle` field; `navigation` is version 6, so Core retires the old value on deploy.
- The scaffolded starter's `cart` measures its free-shipping progress bar against the store's own threshold (the lowest among its delivery methods, in the cart's currency — the amount `⟦store freeShippingThreshold⟧` writes), never a typed one: a cart in euros gets the euro threshold, and a currency with none shows no bar. Its `freeShippingThreshold` field is gone and `showShippingBar` (default on) switches the bar off; `cart` is version 2, so Core retires the old value on deploy.
- The scaffolded starter writes price tokens (WS-1474, WS-1473): any text field of any block may hold a price, `⟦price#… EUR=… ISK=…⟧`, or the store's free-shipping threshold, `⟦store freeShippingThreshold⟧`, and the page writes it in the shopper's currency and the regional format; a sentence whose price has no amount in that currency is left out. `useBlockData` resolves them for every block (`app/composables/usePriceTokens.ts`). The seeded copy's typed prices ("Free shipping over $80", the pricing table's plans) are tokens now. Its URL, email, phone and code fields say `"allowPrices": false`, so Studio offers no Insert price there.
- The scaffolded starter's `hero` card caption reads its product from the catalog (WS-1277): one `captionProduct` reference (`allowProducts`) gives the caption the product's name, its price in the regional format and the shopper's currency, and its link, and hides it while the product is sold out; `captionLabel` now only overrides the name. `captionDetail` and `captionHref` are removed and `hero` is version 3, so Core retires their content on deploy; pick the product again on a page that used them.
- The scaffolded starter writes money, numbers and dates in the organisation's regional format (`runtimeConfig.public.eldra.region`, WS-1277), not the content locale: an English-language Icelandic store prints "4.790 kr." and Icelandic dates on its English pages, and an order's dates fall on the organisation's own calendar day. Its words stay on the content locale. With no regional format published, the content locale formats, as before. `app/composables/useRegionalFormat.ts` is new (`useFormatDate`, `useFormatLocale`, `REGION_KEY`).
- The scaffolded starter's `collection-header` no longer shifts the page when it hydrates (WS-1451): the Read more row is reserved from the first server render and stays hidden, inert and out of the accessibility tree until the description is known to overflow its three-line clamp.
- The scaffolded starter is redesigned as Northwind Goods (WS-1277): a new palette and serif headings in `tokens.json`, 18 CC0 demo photos in `public/images/` (sources in `CREDITS.md`), and new optional fields and variants, so existing content keeps rendering. The header gains an info strip (`infoItems`), labelled tools, a square `brandMark` for small phones, an `account` link and a phone-menu `drawerLayout`, and its cards are now 4:5. The footer is dark by default and gains `address`, `phone`, `email` and `hours`. New variants: `hero` `card`, `trust-strip` `numbered`, `feature-grid` `arched` and `collection-grid` `filter-bar`. `product-carousel` gains filter chips, a grid layout and quick add; `split-content` gains a list of makers and a background; `newsletter` `split` gains a help panel. The product page has an image mosaic with Lightbox zoom and an accordion. The seeded pages drop the announcement bar, since the header's info strip replaces it. The starter README maps every page-builder feature to the file that shows it.
- The scaffolded starter's header declares menu sections and product/collection cards on its `links` field and draws them (WS-1362): a mega panel column of cards, each a picture, a title and a price. Its `navigation` block is version 5 with a `groupsToSections` migration, and its mock is sections; deploying it needs a cms-service that has `groupsToSections`, so deploy the platform first.
- The starter template builds its pages in the store's default currency (`commerce.defaultCurrency`), and never offers the store's own currency once the store turned it off; a cart left in that currency moves to the default, and a business customer's cart stays in ISK (`currency.keepOwnCurrency()` for a theme with business sign-in) (WS-1399).
- `eldra-theme types` asks the gateway for the `declare module '@eldrajs/sdk'` augmentation and
  writes it with the CMS types, so `product.extensions` is typed through the SDK's
  `EldraProductExtensions` registry (WS-434, contract 6.1.0). It is on by default;
  `--no-sdk-augmentation` leaves it out, for a project that does not depend on `@eldrajs/sdk`.
- `eldra-theme deploy` explains a 413 whose body is not JSON instead of printing `gateway responded 413`: a proxy or CDN in front of the API may have refused the upload as too large, with the platform's own artifact limits for comparison.
- `eldra-theme init` scaffolds a starter whose `studioOrigins` default to production Studio (`https://eldra.app`) instead of `https://localhost:4311`, so a deploy that forgets `ELDRA_STUDIO_ORIGIN` still lets production Studio connect to the preview rather than failing silently; `ELDRA_STUDIO_ORIGIN` accepts a comma-separated list.
- `eldra-theme validate` and the plugin build fail naming `package.json: eldra.themeId` when a theme
  declares no id (or an invalid one); `eldra-theme deploy` refuses a build whose
  `.eldra/manifest.json` is not `manifestVersion: 2` with a valid `theme.id` before uploading
  anything. `eldra-theme init` scaffolds the starter with `"eldra": { "themeId": "starter" }`;
  change it to your own theme's id.

- `eldra-theme validate` surfaces the scanner's new message-catalogue errors (an invalid
  `i18n/<tag>.json` key, value, locale file name, or a non-default locale's keys that are not a
  subset of the default locale's) exactly as `@eldrajs/vite-plugin-theme/scan` reports them.
  `eldra-theme types --blocks` (and the Vite plugin's own `.eldra/block-types.d.ts` write) now also
  emits a `type MessageKey = '…' | '…';` union from the theme's default-locale message keys, when it
  ships any — see `@eldrajs/vite-plugin-theme`'s changelog and `docs/theme-design-tokens.md`.

- Fixed: `eldra-theme init` no longer ships a previously built Storybook, coverage report,
  Playwright output or tool cache. The starter copy (used both by the packaged `template/`
  directory and, directly, by `init` itself) now excludes `storybook-static`, `coverage`,
  `test-results`, `playwright-report` and `.cache` in addition to the directories it already
  skipped, driven by one shared exclusion list so both copies always agree.

- `eldra-theme deploy` prints what a deploy **converted** beside what it retired. A version bump
  that turns an existing field's values into a `link` field's rewrites those values rather than
  losing them, and each converted field now gets its own line naming which field was read, which was
  written, how many entries were rewritten and how many of the produced links kept a plain URL
  because they named no catalog or CMS destination:

  ```
  converted navigation.links → links (2 entries, 44 links kept their URL)
  warning: dropped 1 "none" row from navigation.links — the field does not offer that kind
  ```

  The two counts are deliberately in their own units — entries rewritten against link rows produced
  — and rows the destination field's own `kinds` refused get one warning each, naming the kind first
  because that is what an author changes. A drop reason this version does not recognise prints as
  the code the gateway sent. Without this, the entire visible account of a successful conversion was
  the retirement lines, which say content is now read-only — the opposite of what happened.
  `fieldMigrationLines(report)` is exported so a wrapper can print the same lines its own way, with
  the `FieldMigrationReport`, `ConvertedFieldMigration`, `DroppedLinkRows` and
  `RetiredFieldMigration` types. Every part of the report is optional, so deploying against a
  gateway that reports less still works.

- `eldra-theme validate` accepts the new `link` field type. A theme declaring one against an older
  gateway still validates offline; against a newer one the remote `/cms/v1/field-types` list wins,
  as it already did.

- `eldra-theme validate` reports the new `showWhen` conditional-field rules
  (`@eldrajs/vite-plugin-theme`): a condition naming a field that is not a sibling in the same
  field set, naming itself, naming a sibling that is not a `select`/`bool`/`string`, naming one
  that carries `showWhen` itself, listing no values, or listing a value the sibling `select` does
  not offer, each fails validation with a line naming the field.

- `eldra-theme validate` now reads `.eldra/manifest.json` when present and runs the vite plugin's
  advisory local-history check against it, so a storage-incompatible field change or a field removed
  without a declared rename fails validation the same way `pnpm dev`/`build` does, before a deploy
  ever refuses it.
- `eldra-theme deploy` now prints one deduped `<blockApiId>.<fieldId>: <reason>` line per field
  when Core refuses a deploy with `THEME_FIELD_INCOMPATIBLE` (a storage-incompatible field change
  or field removal without a version bump). Previously the CLI only echoed the response's generic
  `detail` sentence and silently dropped the structured `errors.activationRefusal.locations` the
  gateway sends alongside it, so an author saw "theme content compatibility requires confirmation"
  with no indication of which field or fix.
- `eldra-theme deploy` prints one line per field Core retired during the deploy:
  `retired <blockApiId>.<fieldId> → <retiredAs> (<reason>, <migratedCount> entries) — previous
content is read-only in Studio`, reading the new `syncResult.fieldMigrations.retired` array
  (`DeploySyncResult.fieldMigrations`).
- First release under the `@eldrajs` scope, moved from the private `@eldra/theme-cli` package.
- Adds `eldra-theme types --blocks`: scans `blocks/*/block.json` and writes `.eldra/block-types.d.ts`
  without contacting the gateway — the existing `types` behaviour (fetching CMS schema types by
  `--schemas`/`--out`) is unchanged when the flag is omitted.
