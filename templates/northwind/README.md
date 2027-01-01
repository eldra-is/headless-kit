# Northwind

A site template [Eldra](https://eldra.is) offers when a website is made in Studio: a web shop, made from
the starter of the [headless kit](https://github.com/eldra-is/headless-kit)
(`examples/starter-nuxt`). [The templates' README](https://github.com/eldra-is/headless-kit/tree/main/templates#readme)
says how to change one.

## Demo data

A new shop can take demo data with the template: eight products with photos, and the pages, menu and
footer that go with them. It is in `demo/`, and `demo` in `template.json` counts it
(`{ "products": 8, "pages": 5 }`). This is the form, version 1. A reader refuses a `formatVersion` it
does not know; a member is added or taken away only with a new one.

| File                 | What it is                                                                |
| -------------------- | ------------------------------------------------------------------------- |
| `demo/catalog.json`  | Photos, brands, categories, products with prices and stock, collections   |
| `demo/seeds.json`    | The pages, route templates, header and footer that take the theme's place |
| `demo/images/*.webp` | The photos, at most 18 and 512 KB each                                    |
| `demo/CREDITS.md`    | Where each photo is from. Every one is CC0 1.0                            |

### `demo/catalog.json`

```json
{
  "formatVersion": 1,
  "locales": ["en-US", "is-IS"],
  "currencies": ["ISK", "EUR", "USD", "GBP", "DKK", "SEK", "NOK"],
  "images": [
    {
      "key": "mug",
      "file": "images/mug.webp",
      "altText": { "en-US": "A patterned mug", "is-IS": "Mynstruð krús" }
    }
  ],
  "brands": [
    {
      "key": "harbour-pottery",
      "slug": "demo-harbour-pottery",
      "name": "Harbour Pottery",
      "description": { "en-US": "Stoneware.", "is-IS": "Steinleir." }
    }
  ],
  "categories": [
    {
      "key": "ceramics",
      "slug": "demo-ceramics",
      "title": { "en-US": "Ceramics", "is-IS": "Keramík" },
      "description": { "en-US": "Mugs and pots.", "is-IS": "Krúsir og pottar." },
      "image": "mug"
    }
  ],
  "products": [
    {
      "key": "terracotta-pot",
      "slug": "demo-terracotta-pot",
      "title": { "en-US": "Terracotta pot", "is-IS": "Blómapottur" },
      "description": { "en-US": "An unglazed pot.", "is-IS": "Óglerjaður pottur." },
      "brand": "harbour-pottery",
      "categories": ["ceramics"],
      "weightGrams": 900,
      "images": ["mug"],
      "options": [
        {
          "key": "size",
          "kind": "none",
          "name": { "en-US": "Size", "is-IS": "Stærð" },
          "values": [{ "key": "small", "name": { "en-US": "Small", "is-IS": "Lítill" } }]
        }
      ],
      "variants": [
        {
          "sku": "DEMO-POT-SMALL",
          "options": { "size": "small" },
          "prices": {
            "ISK": 1990,
            "EUR": 1400,
            "USD": 1500,
            "GBP": 1200,
            "DKK": 9900,
            "SEK": 14900,
            "NOK": 15900
          },
          "stock": 20
        }
      ]
    }
  ],
  "collections": [
    {
      "key": "gifts",
      "slug": "demo-gifts",
      "title": { "en-US": "Gifts", "is-IS": "Gjafir" },
      "description": { "en-US": "Easy to give.", "is-IS": "Gaman að gefa." },
      "image": "mug",
      "products": ["terracotta-pot"]
    }
  ]
}
```

- **`key`** names a thing for good: an id is made from it, so it never changes and is never used
  again for something else. No two brands, categories, products or collections share one. Photos have
  keys of their own. `brand`, `categories`, `products`, `image` and `images` hold keys, never slugs.
- **Texts** (`title`, `description`, `altText`, an option's or a value's `name`) are one line of plain
  text for every locale of `locales`, and nothing else. A product's `description` is one paragraph. A
  brand's `name` is the same in every language.
- **`prices`** is what a shopper pays, in every currency of `currencies`, in minor units: 1400 is
  14 euros, and 1990 is 1990 Icelandic krónur, which have no minor unit. `compareAtPrices`, on a
  product with a lowered price, has the same form and is higher in every currency.
- **`options`** is empty for a product with one variant, and that variant's `options` is `{}`.
  Otherwise there is exactly one variant for each combination, with an option key and a value key in
  the order of `options`. `kind` is `none`, `color` or `custom`. Every value of a `color` option has a
  `swatch` (`#rrggbb`), and no other has one.
- **`categories`** has at least one, the first is the main one, and all are at the top level: their
  page is `/categories/<slug>`. `images` has at least one, the first is the one on the product card.
- The order of every list is the order to show it in. `stock` may be 0.
- **`descriptionDoc`** is a product's formatted description, a TipTap document for every locale, beside
  `description`, which stays the plain text. Its nodes are `doc`, `paragraph`, `heading`, `text`,
  `bulletList`, `orderedList`, `listItem`, `table`, `tableRow`, `tableHeader`, `tableCell` and
  `hardBreak`, its marks `bold` and `italic`, and each document is at most 64 KB. A platform before
  contract 6.65.0 shows `description`.
- A site that sells nothing has empty `brands`, `categories`, `products` and `collections`, and
  `images` holds the pictures of its pages.
- Optional: `image` anywhere, a product's `brand` and `descriptionDoc`, a variant's `compareAtPrices`. The rest is always
  there. Every slug starts with `demo-` and every SKU with `DEMO-`.

### `demo/seeds.json`

```json
{
  "formatVersion": 1,
  "templates": [
    {
      "routePattern": "/",
      "schemaApiId": "home",
      "title": "Home",
      "blocks": [
        {
          "id": "home-hero",
          "apiId": "hero",
          "data": {
            "variant": "card",
            "heading": { "en-US": "Made slowly, used daily", "is-IS": "Gert í rólegheitum" },
            "image": { "assetId": "demo-photo:hero" }
          }
        }
      ],
      "layout": { "version": 1, "root": { "id": "root", "type": "flex", "children": [] } }
    }
  ],
  "templateRoles": {
    "header": { "apiId": "navigation", "data": {} },
    "footer": { "apiId": "footer", "data": {} }
  },
  "pageSeeds": [
    {
      "slug": "help",
      "title": "Help",
      "blocks": [{ "type": "@header" }, { "type": "faq", "data": {} }, { "type": "@footer" }]
    }
  ],
  "contentPages": ["help"],
  "pageTitles": { "help": { "en-US": "Help", "is-IS": "Hjálp" } }
}
```

- **`templates`, `templateRoles` and `pageSeeds`** have the form they have in `manifest.json`, and each
  replaces the manifest's whole member. They hold everything the theme starts with, not only what the
  demo adds.
- **A photo is a placeholder** until it has been imported: a media value whose `assetId` is
  `demo-photo:<key>`, the key being one of `images` in `catalog.json`. Put the asset's id in the place
  of that string and leave the rest of the value as it is.
- **A photo that was not imported is taken out**: remove the media value, with the name it stands
  under. That always leaves valid seeds, because no placeholder stands in a list or in a field that
  needs a value. No placeholder may be left, or the page is refused.
- A **localized** field has one value per locale (`{ "en-US": …, "is-IS": … }`); every other field has
  a plain one. Eldra gives each language of the shop its own, and a language that is not there the
  text of the shop's main language.
- **Links** go to the site itself: `/`, a slug of `pageSeeds`, or `/products/<slug>`,
  `/categories/<slug>` and `/collections/<slug>` of `catalog.json`. A collection block names its
  collection as `{ "_type": "collection", "slug": "demo-…" }`, which Eldra looks up in the shop, so the
  collections are made first.
- **`contentPages`** are the pages that are the demo's own, by slug. The other page seeds are the
  theme's and belong to the site with or without the demo.
- **`pageTitles`** has every page's title in every locale. `title` in a page seed is one text, in
  English; the title in the shop's main language is put in its place.
