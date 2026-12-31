# UI components

`@eldrajs/ui` is a public, MIT-licensed Vue 3 component library for Eldra storefronts: accessible
(WCAG 2.2 AA) actions, forms, display, commerce and layout components, plus navigation, overlay and
feedback components, themed entirely through CSS design tokens rather than a fixed look. It has no
dependency on Studio, a theme, or any other package in this kit; any Vue 3 project can install it on
its own.

```bash
pnpm add @eldrajs/ui vue
```

<script setup>
import { Badge, Button, Price } from '@eldrajs/ui';
</script>

<div class="eldra-demo">
  <Button variant="primary">Add to cart</Button>
  <Button variant="outline">Save for later</Button>
  <Badge variant="sale">Sale</Badge>
  <Price :amount="349000" :compare-at="429000" currency="ISK" locale="is-IS" />
</div>

```vue
<script setup lang="ts">
import { Badge, Button, Price } from '@eldrajs/ui';
</script>

<template>
  <Button variant="primary">Add to cart</Button>
  <Button variant="outline">Save for later</Button>
  <Badge variant="sale">Sale</Badge>
  <Price :amount="349000" :compare-at="429000" currency="ISK" locale="is-IS" />
</template>
```

Components are exported unprefixed from the root entry (`Button`, `Select`, …) and are not
registered globally — import what you use, or opt into `<EldraButton>`-style auto-imports with the
`@eldrajs/ui/resolver` entry for
[`unplugin-vue-components`](https://github.com/unplugin/unplugin-vue-components).

## Components

Every component `@eldrajs/ui` ships, one line each (see `packages/ui/README.md`'s Customisation
table and Storybook for the full contract of each).

**Actions and forms**

- `Button` / `ButtonGroup` — a button (or link styled as one), with loading/icon-only states, and
  a `role="group"` wrapper that lays related buttons out together.
- `Input` / `Textarea` — a labelled single- or multi-line text field with the shared field
  boundary, masks and error states.
- `UnitInput` / `CurrencyInput` — a numeric field that keeps a locale-formatted string in view at
  all times; `CurrencyInput` is a `UnitInput` with currency formatting always on.
- `QuantityStepper` — a numeric +/− stepper for cart and line-item quantities.
- `Checkbox` / `CheckboxGroup` — a labelled checkbox, and a `role="group"` of related ones sharing
  one label and error.
- `RadioGroup` — a `role="radiogroup"` of plain or card-styled radio options.
- `SegmentedControl`: one choice out of a few, drawn as joined buttons over native radios, with
  optional icons.
- `Switch` — a labelled on/off toggle.
- `RangeSlider` — two thumbs on one track for a span of numbers, with an optional row of typed
  fields that set the same value by another route.
- `Select` / `MultiSelect` — a single- or multi-value select with a popover listbox.
- `SearchBar` — a typeahead search field with a popover results panel.
- `Autocomplete` — a free-text field with a list of suggestions under it that the caller
  supplies (an address lookup); choosing one fills the field, and anything may be typed and kept.
- `PhoneInput` — a phone number field with a searchable country picker, as-you-type spacing and
  an E.164 value, from the `@eldrajs/ui/phone` entry (it needs the optional `libphonenumber-js`
  peer; see `packages/ui/README.md`, "`./phone`"). `FieldPhoneInput` and `phoneRule` for
  vee-validate are in `@eldrajs/ui/phone/vee-validate`.
- `CountryFlag` — a country's flag by its two-letter code, from the `@eldrajs/ui/flag` entry (no
  peer; the artwork is a lazy chunk shared with `PhoneInput`).
- `VariantPicker` — a product's option groups, rendered as pills or colour swatches.
- `Link` — an inline or standalone link, with the package's own external-link and underline
  conventions.
- `FieldWrapper` — the label/help/error layout every form control renders inside.
- `FormLayout` — the form shell: heading, fields, a status region and an actions row.
- `SiteForm`: any form built in Studio, drawn from its definition and submitted through the SDK,
  with the platform's own checks, the honeypot and Turnstile (`useSiteForm` for markup of your own;
  see `packages/ui/README.md`, "Site forms").
- `Icon` — the shared icon frame the rest of the package draws its icons through.
- `TablerIcon` — any Tabler icon by the name a `tabler-icon` CMS field holds (`cash-register`, or
  the older `IconCashRegister` that content saved before 17 Oct 2026 may hold), drawn into the
  server HTML; only the icons a page draws reach the browser.
- `VisuallyHidden` — text present for assistive technology only.

**Display, commerce and layout**

- `Container` / `Section` — the max-width/gutter wrapper and the vertical-spacing/background
  wrapper every block is built from.
- `Image` — the responsive media frame every card and block builds on (fixed aspect ratio, focal
  point, zoom, a live "no image" placeholder). A zoomed crop multiplies `sizes` by the zoom, so it
  stays sharp ([An art-directed crop](images.md#an-art-directed-crop)); `zoomOrigin="focal"` and
  `crops` give exact crops, one per media condition ([An exact crop](images.md#an-exact-crop)).
- `Badge` / `StockBadge` — a small status/count pill, and an icon-plus-word inventory status line
  (in stock, low stock, preorder, out of stock).
- `Price` — a formatted amount, with an automatic sale/compare-at state.
- `Rating` — a read-only five-star rating in half steps, optionally linked to a store's reviews.
- `Avatar` / `AvatarGroup` — a round image/initials/icon identity atom, and a stacked row of them
  with a "+N" overflow count.
- `LogoItem` — one logo cell in a stockist or press logo cloud.
- `Skeleton` — a neutral, shimmering loading placeholder shape.
- `Spinner` — the turning circle `Button` draws while loading, for a wait outside a button;
  decorative unless `label` names it.
- `ProgressBar`: a horizontal bar for how much of something is used or done, in four tones. It draws
  no text; `ariaLabel` names it for screen readers.
- `Notice` — an inline message that stays in the page flow (information, success, warning or
  danger), with an optional icon, title, actions and close button (`closable`, which emits
  `close`); a polite status, or an alert for danger.
- `StepIndicator` — a non-interactive ordered list of done, current and upcoming steps,
  horizontal or vertical, each with an optional secondary line.
- `EmptyState` — the shared "nothing here / no results / error" panel shown inside a block.
- `EditorPlaceholder` — Studio's own hint for an unfilled block field; never rendered on the live
  storefront.
- `Chip` / `ChipGroup` — a removable tag or selectable filter pill, and a `role="group"` of them,
  or a `radiogroup` holding one choice with `:multiple="false"`
  (an operator addition beyond the design spec — see the README).
- `ContentCard` / `FeatureCard` — an editorial/journal card (media, eyebrow, title, excerpt, meta),
  and an icon tile plus title and body, optionally linked.
- `ProductCard` — the product tile used in grids, carousels and search results, composing `Image`,
  `Price`, `Rating`, `Badge`, `StockBadge` and `Button`.
- `FilterPanel` — the faceted product filter a collection or search page is narrowed with:
  collapsible facet groups with counts, real colour swatches, size tiles grouped by size system, a
  price range with an optional histogram, and availability switches, in a sidebar or inside the
  filter drawer. It is controlled and URL-free — the selection comes out as `v-model`/`change` and
  the owning page keeps the query string, the debounce and the result count — and every rule it runs
  on (the selection model, the badge count, the collapsed summary, the facet search, which values
  are disabled, a swatch check mark's ink) is exported as a pure function beside it.

**Navigation, overlays and feedback**

- `Dialog` — a small modal window for one decision or a short form, native `<dialog>` +
  `showModal()` with no custom focus trap (`useDialog` and `dialogStack` in `packages/ui/README.md`
  own the shared modal rules — nested modals with `Esc`/a backdrop click acting only on the topmost
  one, initial focus, focus return, the scroll lock — for every modal surface built on top of them).
- `Tabs` / `Tab` / `TabPanel` — an APG-pattern tab list that switches between sibling panels in
  place, `underline` or `pills`, data-driven (`items`) or built from `Tab`/`TabPanel` children.
- `Accordion` / `AccordionItem` — a stack of native `<details>`/`<summary>` disclosure rows, single-
  or multiple-open, with an optional link row for a menu entry without children.
- `Expand`: animates the height of one element shown with `v-if` or `v-show`, such as a block a
  switch reveals.
- `Drawer` — a modal side sheet for long content (the cart, filters, quick view from the right;
  the mobile menu from the left), built on the same `useDialog` contract as `Dialog` and sharing
  its modal stack (a `Dialog` may open on top of it — Esc/a backdrop click act only on the topmost).
- `Tooltip` — a short, non-modal text label naming or describing an icon-only trigger on hover and
  keyboard focus (WCAG 1.4.13: dismissible, hoverable, persistent).
- `Popover` — a generic non-modal trigger + floating panel for filters, a small form or help text (an operator
  addition beyond the design spec — see the README), built on the same `usePopover` machinery as
  `Select`'s own popup. For a list of actions use `Menu`.
- `Menu` / `MenuItem`: a list of actions on your own button, built on `Popover`, with the arrow
  keys, `Home` and `End`, and focus back on the button once an item is selected.
- `Pagination` — numbered page links with previous/next, collapsing to a compact "Page 2 of 12"
  form below 48rem of its own width (a `@container` query, not the viewport); real links with
  `hrefForPage`, or buttons emitting `update:page` without it.
- `LoadMore` — a "Showing 24 of 96 products" live status, a progress meter and a button that hides
  once everything is shown, for collections where browsing matters more than position.
- `SearchModal` — the Search bar's field, results panel and listbox inside a native `<dialog>`,
  opened by a consumer's own trigger or by `/`/`⌘K`/`Ctrl+K` from anywhere, sharing `useDialog`'s
  contract with `Dialog` and `Drawer` and reusing `SearchBar`'s own `SearchResultsPanel`/
  `useListbox`.
- `Toast` / `Toaster` — a brief, non-blocking status message in a fixed bottom-right region, raised
  from anywhere with `useToast()` (a module-level queue, not a `provide`d instance) and rendered by
  one `<Toaster />` mounted near an app's root. Auto-dismisses per variant (success 6s, warning
  10s, danger never; at least 10s with an action, and a button action closes its toast when
  pressed), pauses while hovered or focused, and teleports into an open `Dialog` instead
  of `<body>` while one is open (see `packages/ui/README.md`'s Composables section).
- `Carousel` — a native scroll-snap track with arrows, an optional counter and dots, and optional
  autoplay with a mandatory Pause/Play button (WCAG 2.2.2); never loops except autoplay wrapping
  from the last slide back to the first. Touch swipes natively; mouse/pen drag (`draggable`,
  default `true`) snaps to the nearest slide on release, biased one slide further by a fast flick.
  `useCarousel` (also exported) is the whole behaviour with no rendering of its own, reused
  unchanged by the Lightbox's own track. One tab stop for the whole row, as a composite widget
  should have: with cards in the slides, the active slide owns the only entry point (`Tab` moves
  within that card and then leaves the carousel, never into the next card), `←`/`→` move between
  slides from anywhere inside one and `Home`/`End` jump to the ends; a slide with nothing to land
  on becomes that stop itself, so a carousel never has none, and a gallery whose slides hold
  nothing focusable at all keeps the track itself as the one stop with `←`/`→` stepping it. The
  model is applied after mount, so a server-rendered page carries the pre-enhancement shape until
  then. See `packages/ui/README.md`'s `useCarousel` section for the whole rule and what it trades.
- `NavMenu` — a site header's navigation: links, and buttons opening a dropdown or a mega panel of
  columns (descriptions, badges), as a disclosure pattern (`Tab` walks through, the arrow keys
  move along the bar and through a panel, `Escape` returns focus, one panel open); a menu button
  and a `Drawer` below a viewport or container breakpoint, its panels as accordion rows or as
  sections listed open (`drawerLayout`), with entries of its own (`drawerItems`) and a header row
  for a logo and a call to action (`drawerHeader`). `variant` is `ghost`
  (default, a fill on hover) or `muted` (quiet text links). A resolved Studio link tree fits its
  `items` as it is.
- `Breadcrumb` — a `<nav>`/`<ol>` trail back up the catalogue, collapsing its middle levels behind
  an ellipsis button below its own 48rem width (never the viewport) and never truncating a title.
- `Lightbox` — a full-screen native `<dialog>` image viewer for product galleries, built on
  `useDialog` and `useCarousel` unchanged: counter, close, arrows and a caption around a one-
  image-per-view track, with an optional thumbnail strip. Opens at a given `index` (two-way) with
  no scroll animation; `←`/`→` move the image from anywhere in the viewer, not only the track; the
  stage is draggable the same way `Carousel`'s own track is (thumbnails unaffected).

## Loading and revalidating

Two of the commerce components carry two different busy states, and they are opposites rather than
degrees of one thing. `loading` means there is no value yet: `Price` renders a text skeleton,
`ProductCard` replaces the whole card with one. `revalidating` means the value on screen is real but
may be a moment out of date — the state a prerendered storefront is in just after load, when the
page was built with yesterday's price and stock and is refreshing only those two fields live. So
`Price`, `StockBadge` and `ProductCard` (which passes it straight to its price and stock line) keep
the value exactly where it is, dim it to `--eldra-revalidating-opacity`, draw a small spinner
beside it — outside the component's own box, so nothing on the page moves — and mark the root
`aria-busy="true"` with a hidden live region reading "Updating price" / "Updating stock". A refresh
that fails simply turns the flag back off and leaves the value that was already there. `loading`
wins when both are set. A grid should pass `announce: false` alongside `revalidating` and announce
the refresh once at page level — that drops each value's own live region and changes nothing else.

The dim is deep enough to see (`--eldra-revalidating-opacity`, default `0.75`): a value being
refreshed has to read as unsettled rather than as ordinary settled text. That costs contrast for as
long as the read lasts — 0.75 is the deepest dim at which every colour these values are drawn in
still clears 3:1 on every ground the package ships, and it is below 4.5:1 for everything but the
plain `text` colour — so the token is there to move: `0.9` clears 4.5:1 for all six colours on
`background` and on `surface` (`surface-strong` needs `0.94`), and lowering it makes the state
louder at the cost of the 3:1 floor. And when the fresher value lands it **fades in** rather than simply appearing:
the new amount, or the new stock line, is on screen the instant the data changes and fades from
transparent over `--eldra-duration-base`. Nothing fades out, so a stale value is never shown after
the component has stopped saying it is busy, and there is only ever one copy of the value in the
DOM. Under `prefers-reduced-motion: reduce` there is no animation at all and the value simply
changes. A value that is on screen never turns back into a skeleton.

## Money and number formatting

Every price the components render is written with the currency's **wide** sign — `ISK 2,800`
under `en-US`/`ISK`, `2.800 kr.` under `is-IS`, `$28.00` for dollars — the form every Eldra surface
writes ([Icelandic formatting](icelandic-formatting.md)). `Price` takes `narrowSymbol`, `false` by
default, as `CurrencyInput` does; pass `true` for the narrow sign. The `formatCurrency` util keeps
the private library's narrow default, so pass `false` to match. `ProductCard`'s own price follows the same default and has no opt-out of
its own — the prop is `Price`'s.

Every number, date and list goes through [`@eldrajs/sdk/format`](icelandic-formatting.md), so Icelandic
prints the same on the server and in Chrome, which ships without Icelandic locale data.

`Price` formats through `formatCurrency` (below), asking it for the currency's own fraction count
as both the maximum and the minimum: a zero-decimal currency prints none, and a two-decimal one
pads, so a column of prices lines up (`$48.00`, not `$48`).

A theme that has to put money in a sentence rather than render a `<Price>` — "Add to cart ·
ISK 2,800", a cart line total, a search suggestion — should format it with the package's own
`formatCurrency` rather than `Intl.NumberFormat`, which prints English in Chrome for an Icelandic
page and so quietly disagrees with every price beside it:

```ts
import { currencySymbol, formatCurrency } from '@eldrajs/ui';

formatCurrency(28, 'en-US', 'USD'); // "$28"       — a field: shows what was typed
formatCurrency(28, 'en-US', 'USD', false, 2, 2); // "$28.00"   — a display: padded
formatCurrency(2800, 'en-US', 'ISK', false, 0, 0); // "ISK 2,800"
currencySymbol('ISK', 'is-IS'); // "kr."
```

`formatCurrency(value, locale, currency, narrowSymbol, maxFraction, minFraction?)` is positional,
with those defaults, because it is one of **three ports of the private Eldra library's own helpers,
and the canonical copy of them** — that library imports `defaultUnitFormat`, `formatUnit` and
`formatCurrency` from here and keeps none of its own, so each signature is its signature and the
output has to stay identical for the arguments it passes. `defaultUnitFormat(options, extraOptions?)`
is the one that holds the rule: it returns the `Intl.NumberFormat`, and the other two are wrappers
over it, so a caller formatting many values builds the formatter once and a caller needing an option
the rule does not cover (`{ minimumFractionDigits: 2 }` on a placeholder) passes `extraOptions`,
which is applied last.

Two things to know about the digits. `minFraction` is the one addition to that library's signature,
and it is display-only: omit it (as that library does) and the minimum is `0`, so `28` is `"$28"` and
`28.5` is `"$28.5"` — right for a field, ragged in a price list; pass
`currencyFractionDigits(currency, locale)` and you get `"$28.00"`. And `maxFraction` defaults to `2`
whatever the currency, so pass that same count when you want the currency's own — which is what keeps
krónur integral and `BHD` at three places; `minFraction` must not exceed it, so a three-decimal
currency needs both. It throws `RangeError` for a code `Intl` rejects, as the original does — guard
it the way `Price` does if it runs inside a `computed`.

`currencySymbol` is this package's own addition: the sign on its own, for a place that names a
currency rather than formatting an amount in it. It never throws. All of them sit alongside
`formatNumber`, `createNumberFormat`, `parseLocaleNumber`, `localeSeparators` and
`currencyFractionDigits` — see `packages/ui/README.md` for the whole set.

## Styles

The components ship prebuilt: a project never compiles the package's styles and needs no Tailwind
to use them. Every class a component renders is `eldra:`-prefixed and every variable it reads is
`--eldra-*`, so nothing collides with a project's own Tailwind. The styles sit in
`@layer components`, below Tailwind's `utilities`, so a class you put on a component (`class`,
`classes`) wins over the component's own.

- `@eldrajs/ui/style.css` — the compiled components with Tailwind's page-wide reset, for a page
  built from the package:

  ```css
  @import '@eldrajs/ui/style.css';
  ```

- `@eldrajs/ui/components.css` — the same without the page-wide reset, for a site with its own CSS
  or its own Tailwind: its own headings, lists and links keep their defaults.

  ```css
  @import '@eldrajs/ui/components.css';
  ```

  Its reset reaches only elements inside a component: each component's outermost element, and
  every panel, bubble or toast region it renders outside it, carries `data-eldra-ui`, and the reset
  applies to those and to the `data-part` elements within them. A site's own `data-part` elements,
  Ark UI and Zag included, keep their defaults. `data-eldra-ui` is public, so a site can use it as a
  hook. The one exception: an element with its own `data-part` passed into a component's slot is
  inside the scope and gets the reset too.

- `@eldrajs/ui/tokens.css` — the `--eldra-*` design token variables only.
- `@eldrajs/ui/tailwind.css` — for a project running Tailwind v4 whose own markup should use the
  same tokens: the tokens, a `@theme` block and the package's utilities. It builds no component,
  so import the prebuilt ones beside it:

  ```css
  @import 'tailwindcss';
  @import '@eldrajs/ui/tailwind.css';
  @import '@eldrajs/ui/components.css';
  ```

`provideEldraScope(name)` marks every component below it with `data-eldra-scope="<name>"`,
teleported parts included, so `[data-eldra-scope='<name>'] { --eldra-color-primary: … }` re-themes
those alone. The package README's "Styles" section has the details.

## Forms

The form components are validation-agnostic: `FieldWrapper` takes an `error` string, `Input` takes
`invalid`, and where those come from is the consuming project's business. For projects that use
[vee-validate](https://vee-validate.logaretm.com/v4/), the optional `@eldrajs/ui/vee-validate` entry
ships `Form` (over `useForm` and `FormLayout`) and a `Field*` component per control (over
`useField`) — see `packages/ui/README.md`'s `./vee-validate` section for the exact list.
`vee-validate ^4.12` is an optional peer; nothing else in the package imports it. A `Field*`
validates when it loses focus and when the form is submitted. A typed field (`FieldInput`,
`FieldTextarea`…) never validates while typing; a choice field (`FieldCheckbox`, `FieldSelect`…)
also validates on each change. Three props per field change that: `validateOnBlur` (default
`true`), `validateOnValueUpdate` (default `false` typed, `true` choice) and `validateOnMount`
(default `false`; it also shows the message at once).

A field's constraints are its `rules`, written as in Eldra Studio: `rules="required|email|max:254"`,
or an object when a value is computed. Call `defineValidationRules()` from
`@eldrajs/ui/vee-validate` once where the app starts: it registers the kit's own rules under
`@vee-validate/rules`' names (`required`, `email`, `min`, `max`, `min_value`, `max_value`,
`between`, `numeric`, `integer`, `decimal`, `regex`, `length`, `digits`, `one_of`, `not_one_of`,
`confirmed`, `url`), with messages in English and Icelandic. A `required` rule is what puts the `*`
on the `FieldWrapper` and native `required` on the control, and a `max` rule sets `maxlength`; never
write `required` on the field. `ruleMessages` gives one field its own words for a rule.

The components' own text (close, clear, "N results"…) can come from the app's vue-i18n through the
optional `@eldrajs/ui/vue-i18n` entry (`useEldraUiI18n()`); see the README's Messages section.

```vue
<Form :validation-schema="schema" @submit="send">
  <template #default="{ errors }">
    <FieldWrapper label="Email address" required :error="errors.email">
      <FieldInput name="email" type="email" autocomplete="email" />
    </FieldWrapper>
  </template>
  <template #actions>
    <Button variant="primary" type="submit">Subscribe</Button>
  </template>
</Form>
```

## More

- [`packages/ui/README.md`](../packages/ui/README.md) — the full reference: install, fonts,
  customisation (tokens, per-component CSS variables, `classes`, slots, `as`), messages and
  localisation, the composables (`useFloating`, `useOverlay`, `useListbox`), the
  `EldraUiResolver`, the `./vee-validate` entry, the accessibility/testing protocol every
  component ships, and every recorded deviation from the design spec.
- Storybook — one story per component state, screenshot-tested against committed baselines. Run it
  locally with `pnpm --filter @eldrajs/ui storybook`, or build it with
  `pnpm --filter @eldrajs/ui build-storybook`. The baselines under `packages/ui/__screenshots__`
  are **macOS/Chromium renderings** and have to be regenerated per platform, which is why
  `pnpm --filter @eldrajs/ui screenshots` is outside `pnpm check` and outside CI.
