# Changelog

## [0.4.9](https://github.com/eldra-is/headless-kit/compare/theme-core-v0.4.8...theme-core-v0.4.9) (2027-01-01)


### Features

* date fields, sold out on cards, gift cards in the cart and the other gaps the site designs found (WS-2673) ([#350](https://github.com/eldra-is/headless-kit/issues/350)) ([e273e16](https://github.com/eldra-is/headless-kit/commit/e273e16c73e08e08e706a2fbe5b54a8122f53ed5))
* lists of published pages, sites without a shop, and room for more site templates (WS-2665) ([#344](https://github.com/eldra-is/headless-kit/issues/344)) ([2bd434b](https://github.com/eldra-is/headless-kit/commit/2bd434bf3775c18b4d4768de46b57c6fcc887f24))
* **theme-core,theme-vue,vite-plugin-theme,theme-nuxt,theme-cli,ui:** WS-2675 a theme can have looks, and forms can be read on coloured sections ([#351](https://github.com/eldra-is/headless-kit/issues/351)) ([9ebd862](https://github.com/eldra-is/headless-kit/commit/9ebd8629bf7f2a62004f598e8d20034e289bc8dd))

## [0.4.8](https://github.com/eldra-is/headless-kit/compare/theme-core-v0.4.7...theme-core-v0.4.8) (2026-12-31)


### Bug Fixes

* **theme-core,theme-vue,starter:** WS-2597 an empty field no longer blanks a page, and entry pages, icons and menu marks are right ([#335](https://github.com/eldra-is/headless-kit/issues/335)) ([ff376a4](https://github.com/eldra-is/headless-kit/commit/ff376a48ea72b7dca7dee897ebc98628099a84f6))

## [0.4.7](https://github.com/eldra-is/headless-kit/compare/theme-core-v0.4.6...theme-core-v0.4.7) (2026-12-13)


### Features

* **theme-core:** WS-2020 listing pages opened with a query show skeletons, not the prerendered default list ([#293](https://github.com/eldra-is/headless-kit/issues/293)) ([46781ad](https://github.com/eldra-is/headless-kit/commit/46781ad1beae6429100ac22bc904fec5cf26deb3))

## [0.4.6](https://github.com/eldra-is/headless-kit/compare/theme-core-v0.4.5...theme-core-v0.4.6) (2026-12-12)


### Features

* WS-1943 one prerender for every currency ([#266](https://github.com/eldra-is/headless-kit/issues/266)) ([72080f7](https://github.com/eldra-is/headless-kit/commit/72080f7fc0d9f887131932a8455f7559cb13cdfd))

## [0.4.5](https://github.com/eldra-is/headless-kit/compare/theme-core-v0.4.4...theme-core-v0.4.5) (2026-12-12)


### Bug Fixes

* **theme-nuxt:** WS-1931 the page builder's draft reads go to the gateway on a same-origin site ([#261](https://github.com/eldra-is/headless-kit/issues/261)) ([843913a](https://github.com/eldra-is/headless-kit/commit/843913a080c27bc332f31013b945a6029531a681))

## [0.4.4](https://github.com/eldra-is/headless-kit/compare/theme-core-v0.4.3...theme-core-v0.4.4) (2026-12-03)


### Bug Fixes

* **starter-nuxt:** cookie follows the cart, menu cards in the page's currency, no hydration mismatch (WS-1718, WS-1719, WS-1720) ([#221](https://github.com/eldra-is/headless-kit/issues/221)) ([bf1487e](https://github.com/eldra-is/headless-kit/commit/bf1487e25db601d19ec87ed94f98da6599aff9c1))

## [0.4.3](https://github.com/eldra-is/headless-kit/compare/theme-core-v0.4.2...theme-core-v0.4.3) (2026-12-01)


### Bug Fixes

* **sdk:** WS-1576 send siteId on site-scoped public reads ([#202](https://github.com/eldra-is/headless-kit/issues/202)) ([08dc15c](https://github.com/eldra-is/headless-kit/commit/08dc15cdbf310c756fcc8778da03d216a59fb06a))

## [0.4.2](https://github.com/eldra-is/headless-kit/compare/theme-core-v0.4.1...theme-core-v0.4.2) (2026-11-29)


### Bug Fixes

* **theme-core:** a nested locale map follows the site's default locale; the card hero heading keeps to two lines (WS-1277) ([#189](https://github.com/eldra-is/headless-kit/issues/189)) ([d03b018](https://github.com/eldra-is/headless-kit/commit/d03b0180a6f7b222a82c1640ff1b716302e4fc27))

## [0.4.1](https://github.com/eldra-is/headless-kit/compare/theme-core-v0.4.0...theme-core-v0.4.1) (2026-11-28)


### Features

* price tokens in any text field, per-currency amounts (WS-1474, WS-1473) ([#180](https://github.com/eldra-is/headless-kit/issues/180)) ([7648335](https://github.com/eldra-is/headless-kit/commit/764833573460c7f23316e3d6d0abc6caf480e56d))
* **theme-core:** a price in canvas rich text is a chip (WS-1474) ([#185](https://github.com/eldra-is/headless-kit/issues/185)) ([dbc20de](https://github.com/eldra-is/headless-kit/commit/dbc20de7031d085c2004c646fba77e4b62b9215a))


### Bug Fixes

* **theme-core:** list-row rich text reports its locale; a price's first click only focuses (WS-1474) ([#184](https://github.com/eldra-is/headless-kit/issues/184)) ([900b65a](https://github.com/eldra-is/headless-kit/commit/900b65a488a1e72d0195d6f69273b315a01f0122))

## [0.4.0](https://github.com/eldra-is/headless-kit/compare/theme-core-v0.3.6...theme-core-v0.4.0) (2026-11-25)


### ⚠ BREAKING CHANGES

* **theme-nuxt:** @eldrajs/theme-nuxt needs Nuxt 4.7.0 or later. On an older Nuxt the module is disabled (Nuxt logs "Module `@eldrajs/theme-nuxt` is disabled due to incompatibility issues"); `nuxt >=4.7.0` is a peer dependency.

### Features

* **theme-core:** menus with sections and product or collection cards (WS-1277) ([#170](https://github.com/eldra-is/headless-kit/issues/170)) ([b6fed54](https://github.com/eldra-is/headless-kit/commit/b6fed54c467cb5e1972c674f0dc7958d0635c968))
* **theme-nuxt:** draft preview sessions and preview parity, needs Nuxt 4.7.0 (WS-1277) ([#168](https://github.com/eldra-is/headless-kit/issues/168)) ([332d35a](https://github.com/eldra-is/headless-kit/commit/332d35a20378b0bd43e50c7e91d9bbb0e2be22d3))

## [0.3.6](https://github.com/eldra-is/headless-kit/compare/theme-core-v0.3.5...theme-core-v0.3.6) (2026-11-23)


### Features

* **commerce:** build and start in the store's default currency when its own is off (WS-1399) ([#166](https://github.com/eldra-is/headless-kit/issues/166)) ([d42d718](https://github.com/eldra-is/headless-kit/commit/d42d71821260229645197265c9a21191b3ea54d1))

## [0.3.5](https://github.com/eldra-is/headless-kit/compare/theme-core-v0.3.4...theme-core-v0.3.5) (2026-11-23)


### Features

* **commerce:** currency picker and prices in the chosen currency (WS-1391) ([#162](https://github.com/eldra-is/headless-kit/issues/162)) ([a6111b1](https://github.com/eldra-is/headless-kit/commit/a6111b10940e5929d03043aeabffb3daadcaa3f6))

## [0.3.4](https://github.com/eldra-is/headless-kit/compare/theme-core-v0.3.3...theme-core-v0.3.4) (2026-11-10)


### Features

* **sdk:** typed product custom fields and the ext filter (WS-434) ([#114](https://github.com/eldra-is/headless-kit/issues/114)) ([d9d885b](https://github.com/eldra-is/headless-kit/commit/d9d885bbbbb8e12895c881aa1b6974b6b5b8aa40))

## [0.3.3](https://github.com/eldra-is/headless-kit/compare/theme-core-v0.3.2...theme-core-v0.3.3) (2026-11-09)


### Bug Fixes

* **starter-nuxt:** products carry no brand; Product.brand is the shop's name (WS-789) ([#111](https://github.com/eldra-is/headless-kit/issues/111)) ([ce67f43](https://github.com/eldra-is/headless-kit/commit/ce67f43bb0efcb2ca67d7968a48dd116236e7c89))

## [0.3.2](https://github.com/eldra-is/headless-kit/compare/theme-core-v0.3.1...theme-core-v0.3.2) (2026-10-26)


### Features

* **theme:** company facts in Organization from the site profile ([#94](https://github.com/eldra-is/headless-kit/issues/94)) ([3867c49](https://github.com/eldra-is/headless-kit/commit/3867c4985a8d92ad4cce43b42f9f33d3e7d1f419))

## [0.3.1](https://github.com/eldra-is/headless-kit/compare/theme-core-v0.3.0...theme-core-v0.3.1) (2026-10-19)


### Features

* **sdk:** send a read-only build token from theme builds, never the deploy token (WS-403, WS-409) ([#68](https://github.com/eldra-is/headless-kit/issues/68)) ([f5b1cfa](https://github.com/eldra-is/headless-kit/commit/f5b1cfab30f867f187346af422e865a46212cfe9))

## [0.3.0](https://github.com/eldra-is/headless-kit/compare/theme-core-v0.2.0...theme-core-v0.3.0) (2026-10-18)


### ⚠ BREAKING CHANGES

* **theme-nuxt:** a build is production unless ELDRA_BUILD_TARGET=preview (WS-387)

### Features

* **sdk:** forms API; confirm and unsubscribe POST the emailed links (WS-386) ([252cc04](https://github.com/eldra-is/headless-kit/commit/252cc0496eaef25039685d25cc14340af255b56c))
* **sdk:** number and url fields and the subscribe consent sentence on form definitions (WS-386) ([252cc04](https://github.com/eldra-is/headless-kit/commit/252cc0496eaef25039685d25cc14340af255b56c))
* **theme-core:** SEO resolver and schema.org JSON-LD builders (WS-382, WS-387) ([252cc04](https://github.com/eldra-is/headless-kit/commit/252cc0496eaef25039685d25cc14340af255b56c))
* **theme-nuxt:** a build is production unless ELDRA_BUILD_TARGET=preview (WS-387) ([252cc04](https://github.com/eldra-is/headless-kit/commit/252cc0496eaef25039685d25cc14340af255b56c))
* **theme-nuxt:** analytics tracker, baked form definitions and useStructuredData (WS-385, WS-386, WS-387) ([252cc04](https://github.com/eldra-is/headless-kit/commit/252cc0496eaef25039685d25cc14340af255b56c))
* **theme-nuxt:** useEldraSeo, sitemap.xml and robots.txt, platform redirects and preview noindex (WS-382, WS-383, WS-384) ([252cc04](https://github.com/eldra-is/headless-kit/commit/252cc0496eaef25039685d25cc14340af255b56c))
* **ui:** Breadcrumb structuredData prop (WS-387) ([252cc04](https://github.com/eldra-is/headless-kit/commit/252cc0496eaef25039685d25cc14340af255b56c))
* **vite-plugin-theme:** formSeeds manifest section (WS-386) ([252cc04](https://github.com/eldra-is/headless-kit/commit/252cc0496eaef25039685d25cc14340af255b56c))
* **vite-plugin-theme:** number and url field types and the subscribe consent sentence in formSeeds (WS-386) ([252cc04](https://github.com/eldra-is/headless-kit/commit/252cc0496eaef25039685d25cc14340af255b56c))

## [0.2.0](https://github.com/eldra-is/headless-kit/compare/theme-core-v0.1.0...theme-core-v0.2.0) (2026-10-18)


### ⚠ BREAKING CHANGES

* **vite-plugin-theme:** require eldra.themeId and emit manifestVersion 2
* **theme-cli:** validate and deploy require a manifest v2 with theme.id; init scaffolds a themeId
* **theme-core:** map theme-owned block schema ids between wire and bare; registerBlockFields requires the theme id

### Features

* **theme-cli:** validate and deploy require a manifest v2 with theme.id; init scaffolds a themeId ([02474d0](https://github.com/eldra-is/headless-kit/commit/02474d058f374d23ce78f7c20cde99d25e8df2e7))
* **theme-core:** map theme-owned block schema ids between wire and bare; registerBlockFields requires the theme id ([02474d0](https://github.com/eldra-is/headless-kit/commit/02474d058f374d23ce78f7c20cde99d25e8df2e7))
* **theme-nuxt:** site icons and web manifest from the platform setting, rendered by the media worker ([02474d0](https://github.com/eldra-is/headless-kit/commit/02474d058f374d23ce78f7c20cde99d25e8df2e7))
* **vite-plugin-theme:** require eldra.themeId and emit manifestVersion 2 ([02474d0](https://github.com/eldra-is/headless-kit/commit/02474d058f374d23ce78f7c20cde99d25e8df2e7))


### Bug Fixes

* **theme-nuxt:** site icon tags replace the theme's own icon, manifest and theme-color tags ([02474d0](https://github.com/eldra-is/headless-kit/commit/02474d058f374d23ce78f7c20cde99d25e8df2e7))

## 0.1.0 (2026-10-10)


### Features

* theme SDK for the page builder — ui library, storefront starter, categories, filters, locales, theme texts ([#37](https://github.com/eldra-is/headless-kit/issues/37)) ([cead3f9](https://github.com/eldra-is/headless-kit/commit/cead3f91eeb5eb9d5bb72bf9a0957c2f4ab1f0b3))
