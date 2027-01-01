// `AvatarGroup`'s own list join is not `reviewsWord`'s kind of formatting problem — it needs
// `Intl.ListFormat`, not a plural rule — so it lives in its own module rather than growing a
// third helper here; see `src/utils/listFormat.ts#formatConjunctionList`.
import { formatConjunctionList } from '../utils/listFormat';

/**
 * The English strings the components emit on their own — the ones a consumer
 * never passes in: an icon-only button's accessible name, a listbox's empty
 * state, a character counter. Everything else is content and comes from props
 * or slots.
 *
 * This object is the shape: `UiMessages` is `typeof enUS`, every other locale
 * is typed against it, and `src/messages/__tests__/parity.spec.ts` fails if a
 * locale is missing a key or changes a function's arity.
 *
 * Sentence case throughout, per the design spec's voice and content rules.
 */
/**
 * Shared between `rating` and `reviewCount` below, so the two sentences that both name a review
 * count (`Rating`'s accessible sentence and the linked variant's visible "128 reviews" text) never
 * drift onto two different plural rules.
 */
function reviewsWord(n: number): string {
  return n === 1 ? 'review' : 'reviews';
}

export const enUS = {
  /** Empties a field or a selection. */
  clear: 'Clear',
  /** Dismisses a dialog, a notice, or a drawer with no name (see `closeDrawer`). */
  close: 'Close',
  /**
   * A `Drawer`'s close button, when the drawer has a name to put in it (spec "Drawer" →
   * Accessibility: "Close button names the drawer: 'Close cart', 'Close menu', 'Close filters'").
   * `name` is whatever names the drawer — its `title` text if it has one, else its `ariaLabel` —
   * so a consumer names the exact wording by choosing that prop's value (`title="Cart"` reads
   * "Close Cart"). Falls back to the plain `close` above when the drawer has neither.
   */
  closeDrawer: (name: string) => `Close ${name}`,
  /** The `SearchModal`'s close button (desktop and tablet) — distinct from the plain `close` above
   *  because the design spec gives it this exact wording (spec "Search modal" → Sizes, Close row:
   *  "'Close search'"), unlike `Dialog`/`Drawer`'s generic "Close". */
  closeSearch: 'Close search',
  /** The `SearchModal`'s own text button on phones, replacing the icon `closeSearch` button there
   *  (spec "Search modal" → Sizes, Close row: "'Cancel' small ghost text button"). */
  cancel: 'Cancel',
  /** The `SearchModal`'s clear button (spec "Search modal" → Sizes, Clear row: "'Clear search'") —
   *  distinct from the plain `clear` above for the same reason `closeSearch` is. */
  clearSearch: 'Clear search',
  /** A `Toast`'s close button (spec "Toast" -> Accessibility: `aria-label="Dismiss notification"`)
   *  — distinct from `close` above, which is the generic word `Dialog` and future modal surfaces
   *  use for the same button. */
  dismissNotification: 'Dismiss notification',
  /** A `Toaster`'s own region (spec "Toast" -> Accessibility: `aria-label="Notifications"`, on the
   *  `role="status" aria-live="polite"` element). */
  notifications: 'Notifications',
  /** Accompanies a spinner or a busy region. */
  loading: 'Loading',
  /**
   * Marks a field that may be left empty. The `FieldWrapper` renders it in parentheses, so the
   * spec's optional mark reads "(optional)" — hence the lower case here, unlike the labels above.
   */
  optional: 'optional',
  /** Marks a field that must be filled in. */
  required: 'Required',
  /** The search control's own label. */
  search: 'Search',
  /**
   * Shown by a `Select` with no value (spec "Select" -> Properties, `placeholder`: default
   * `"Select"`). Two words would not fit a narrow filter bar's trigger, and the field's own label
   * already says which choice this is.
   */
  selectPlaceholder: 'Select',
  /**
   * Shown by a `MultiSelect` with no value (spec "Multi-select" -> Properties, `placeholder`:
   * default `"Any"`). It reads as a filter's "no filter applied", which is what a multi-select
   * mostly is, and the field's own label says which choice it belongs to.
   */
  multiSelectPlaceholder: 'Any',
  /** Shown when a filtered list has nothing to show. */
  noResults: 'No results',
  /**
   * A `SearchBar`'s no-results title (spec "Search bar" -> Panel views, `none`: '"No results for
   * “q”"'). Deliberately not `noMatchesFor`, which is a `Select`'s own empty state and whose
   * "matches" is that section's own word.
   */
  noResultsFor: (query: string) => `No results for “${query}”`,
  /**
   * A `Select`'s empty state while a search query is showing (spec "Select" -> Behaviour, Search:
   * 'With no matches, the empty state "No matches for “query”" shows as real text'). The
   * curly quotation marks are the spec's own.
   */
  noMatchesFor: (query: string) => `No matches for “${query}”`,
  /** A creatable `Select`'s or `MultiSelect`'s last row, offering the query as a new option. */
  createOption: (query: string) => `Create “${query}”`,
  /** The overflow badge on a `MultiSelect` that cannot show every tag. */
  moreSelected: (n: number) => `+${n}`,
  /** The accessible name of a selected tag's remove button. */
  removeTag: (label: string) => `Remove ${label}`,
  /**
   * Names a `MultiSelect`'s tag list. Inside a `FieldWrapper` it is joined with the field's own
   * label, so the list reads "Selected categories".
   */
  selected: 'Selected',
  /** A `MultiSelect` footer's live count. */
  selectedCount: (n: number) => `${n} selected`,
  /** A `MultiSelect` footer's live count with nothing chosen. */
  noneSelected: 'None selected',
  /** Closes a `MultiSelect`'s popover. It commits nothing: every toggle already applied. */
  done: 'Done',
  /** A `MultiSelect` footer's button that selects every option shown (`selectAll`). */
  selectAll: 'Select all',
  /** The accessible name of a `QuantityStepper`'s minus button. */
  decrease: 'Decrease',
  /** The accessible name of a `QuantityStepper`'s plus button. */
  increase: 'Increase',
  /** The accessible name of a `QuantityStepper`'s field. */
  quantity: 'Quantity',
  /** A `QuantityStepper`'s polite live-region announcement after a settled change. */
  quantityUpdated: (n: number) => `Quantity: ${n}`,
  /** A `RangeSlider` thumb's and field's name with no visible group label to join it to. */
  minimum: 'Minimum',
  /** The same, for the other end of the range. */
  maximum: 'Maximum',
  /**
   * A `RangeSlider` thumb's and field's name built from the visible group label, so a price
   * filter's two ends read "Minimum price" and "Maximum price" (spec "Range slider" →
   * Accessibility). `name` is the control's own `label`; the same shape as `closeDrawer` above.
   */
  minimumOf: (name: string) => `Minimum ${name}`,
  /** The same, for the other end of the range. */
  maximumOf: (name: string) => `Maximum ${name}`,
  /** The word between a `RangeSlider`'s two typed fields (spec "Range slider" → Anatomy item 6).
   *  Decorative: both fields are already named, so it is `aria-hidden`. */
  to: 'to',
  /** Appended to a link that opens a new browsing context. */
  opensInNewTab: '(opens in a new tab)',
  /** A position-in-a-set counter, e.g. a carousel's slide count. */
  counter: (n: number, max: number) => `${n} / ${max}`,
  /** `Carousel`'s previous-arrow accessible name (spec "Carousel" → Accessibility: "'Previous
   * slide' ... (galleries)"; used uniformly for product rows too — see `Carousel.vue`'s own
   * comment on why one label serves both variants). */
  previous: 'Previous slide',
  /** `Carousel`'s next-arrow accessible name. */
  next: 'Next slide',
  /** `Carousel`'s Pause/Play button, both its visible text and (with no autoplay-specific
   * "slideshow" suffix — a deliberate simplification, recorded under Deviations in the README)
   * its accessible name while playing. */
  pause: 'Pause',
  /** `Carousel`'s Pause/Play button while paused. */
  play: 'Play',
  /** A `Carousel` slide's accessible label (spec "Carousel" → Accessibility: `aria-label="2 of
   * 4"`), `position` and `total` both 1-based. */
  slideOf: (position: number, total: number) => `${position} of ${total}`,
  /** A `Carousel` dot's accessible name (spec "Carousel" → Accessibility: `aria-label="Go to
   * slide 3"`), 1-based. */
  goToSlide: (n: number) => `Go to slide ${n}`,
  /** A `Carousel` track's own accessible name (spec "Carousel" → Accessibility: the track needs
   * "a label" distinct from the region's own — the spec's own examples are "Bestsellers,
   * scrollable list" for a product row and "Slides" for a gallery; this package uses the single
   * generic word for both, recorded under Deviations in the README). */
  slides: 'Slides',
  /** How to operate a `Carousel` whose slides hold their own links or buttons, read once when
   *  focus enters the carousel (it describes the carousel itself, not each slide — see
   *  `Carousel.vue`'s own `instructionsId` comment). Spec "Keyboard": a composite widget "take[s]
   *  one tab stop and use[s] arrow keys inside", which is worth saying out loud to the one visitor
   *  who cannot see the row of cards it applies to. */
  slideInstructions:
    'Use the left and right arrow keys to move between slides. Press Tab to move within the current slide.',
  /** A `Lightbox`'s close button (spec "Lightbox" → Anatomy, part 3: "'Close image viewer'") —
   *  distinct from `close` above, the same way `dismissNotification` is distinct from it for
   *  `Toast`: a full-screen image viewer is not "a dialog" to the person closing it. */
  closeLightbox: 'Close image viewer',
  /** A `Lightbox` arrow's accessible name (spec "Lightbox" → Accessibility: "'Previous image' /
   *  'Next image'"). Deliberately `*Image`, not `Carousel`'s own `previous`/`next` ("…slide"): the
   *  Lightbox spec's own wording never says "slide" anywhere in its Anatomy or Accessibility
   *  sections, even though it is built on the same track internally. */
  previousImage: 'Previous image',
  /** A `Lightbox` arrow's accessible name. See `previousImage`. */
  nextImage: 'Next image',
  /** A `Lightbox` slide's accessible label (spec "Lightbox" → Accessibility: `aria-label="2 of
   *  4"`), `position` and `total` both 1-based — the same shape as `Carousel`'s own `slideOf`, but
   *  its own key: a consumer overriding one must not silently change the other's wording. */
  imageOf: (position: number, total: number) => `${position} of ${total}`,
  /**
   * A `Lightbox` thumbnail's accessible name. The spec's own wording ("With thumbnails" → "each
   * 'Go to slide n'") reuses `Carousel`'s dot phrasing verbatim, but this package gives `Lightbox`
   * its own `*Image` vocabulary throughout (see `previousImage`/`imageOf` above) rather than
   * surfacing "slide" — an internal implementation detail this component's own track shares with
   * `Carousel` — to the person using it. Recorded under Deviations in the README.
   */
  goToImage: (n: number) => `Go to image ${n}`,
  /** A `Lightbox` track's own accessible name (spec "Lightbox" → Accessibility: "Track: focusable
   *  (`tabindex="0"`), `aria-label="Images"`") — the spec's own literal word, not `Carousel`'s
   *  `slides` key: unlike the rest of this component's vocabulary (see `previousImage`/`imageOf`/
   *  `goToImage` above), the spec gives the track a specific, real word here rather than leaving it
   *  to this package's own generic choice, so it gets its own key instead of reusing `slides`. */
  lightboxImages: 'Images',
  /** A `Lightbox` (`zoom`) button's name while the image is fitted to the screen. */
  lightboxZoomIn: 'Zoom in',
  /** The same button's name while the image is zoomed. */
  lightboxZoomOut: 'Zoom out',
  /** A `Textarea`'s remaining-characters hint, announced once at 80% of the limit. */
  charactersLeft: (n: number) => `${n} ${n === 1 ? 'character' : 'characters'} left`,
  /** A `Textarea`'s over-the-limit hint, announced once when the limit is passed. */
  overLimit: (n: number) => `Over the limit by ${n}`,
  /** A product that cannot be bought. `ProductCard`'s own sold-out `Badge`, and `StockBadge`'s
   * default copy for `level="out"` — one key, not two, for the same English/Icelandic phrase. */
  soldOut: 'Sold out',
  /**
   * `ProductCard`'s "New" badge (spec "Product card" → Anatomy, part 2). A plain string, unlike
   * `quickAdd` below: the word never takes a value, so it needs no function.
   */
  newBadge: 'New',
  /**
   * `ProductCard`'s quick-add button's *visible* text (spec "Product card" → Anatomy, part 8:
   * "Quick add"). Separate from `quickAdd` below — see that key's own comment for why the two are
   * not the same string.
   */
  quickAddLabel: 'Quick add',
  /**
   * `ProductCard`'s quick-add button's full accessible name (spec "Product card" → Accessibility:
   * "Quick add names the product: 'Quick add' + hidden ' Merino crew sweater'"), a *function*
   * rather than the visible label plus an appended title: the English spec text always puts the
   * product name last, but a locale's natural word order need not — `is-IS`'s own translation
   * puts it in the middle ("Setja {title} í körfu") — so the whole sentence has to be one
   * catalogue entry a locale can reorder freely, not `quickAddLabel` plus a raw suffix glued on
   * by the component. Applied as the button's `aria-label`, which replaces the *visible* text for
   * accessible-name purposes (confirmed: a fallthrough `aria-label` on `<Button>` overrides its
   * own computed one — see `ProductCard.vue`'s own comment), so the visible/hidden split the spec
   * draws for English is honoured without constraining every locale to the same shape.
   */
  quickAdd: (title: string) => `Quick add ${title}`,
  /** `ProductCard`'s line in place of the price for a product with no price in the chosen currency. */
  notSoldInCurrency: (currency: string) => `Not available in ${currency}`,
  /**
   * `ProductCard`'s loading skeleton's accessible name (spec "Product card" → Variants, Loading
   * row: `aria-label="Loading product"`).
   */
  loadingProduct: 'Loading product',
  /**
   * `ProductCard`'s colour dots' hidden summary (spec "Product card" → Anatomy, part 7: 'hidden
   * "Available in 5 colours"'; → Accessibility: "Colour dots are `aria-hidden`, summarised by
   * hidden 'Available in 5 colours'"). The dots themselves carry no text of their own.
   */
  swatchesAvailable: (n: number) => `Available in ${n} ${n === 1 ? 'colour' : 'colours'}`,
  /** `Image`'s live placeholder text, shown next to the photo icon when there is no `media` (spec
   * "Image" → Variants, "Placeholder (live)" row). */
  noImage: 'No image',
  /** `CurrencyPicker`'s label: visually hidden in a header, shown in a menu. */
  currencyPickerLabel: 'Currency',
  /** `Image`'s live placeholder's accessible name (spec "Image" → Accessibility: 'otherwise it
   * gets `role="img"` and `aria-label="No image available"`'), omitted when `decorative` is on. */
  noImageAvailable: 'No image available',
  /**
   * `LogoItem`'s default `linkContext` (spec "Logo item" → Properties, `linkContext` row: `"
   * (stockist site)"` when `href` is external), appended to a linked logo's accessible name —
   * "Kiln Street (stockist site)". Only used when `href` looks external and no `linkContext` was
   * given; an on-site stockist page link gets no extra context.
   */
  stockistSite: ' (stockist site)',
  /** A `StockBadge`'s default copy for `level="in"` (spec "Badge" → Stock status line). */
  stockIn: 'In stock, ships in 1–2 days',
  /**
   * A `StockBadge`'s default copy for `level="low"` (spec "Badge" → Stock status line): "Low
   * stock: only 3 left" is the spec's own example with a quantity of 3. With no `quantity` there
   * is nothing to count, so the copy drops the count rather than fabricate one.
   */
  stockLow: (n: number | null) => (n === null ? 'Low stock' : `Low stock: only ${n} left`),
  /**
   * A `StockBadge`'s default copy for `level="preorder"` (spec "Badge" → Stock status line): the
   * spec's own example is "Pre-order, ships 14 Nov", but `StockBadge` has no `date` prop to fill
   * that in — a store that knows the ship date passes it here or overrides the whole line with
   * `message`. With no date this reads as plain "Pre-order".
   */
  stockPreorder: (date?: string) =>
    date === undefined || date === '' ? 'Pre-order' : `Pre-order, ships ${date}`,
  /**
   * A `Price`'s visually hidden label before the current amount when on sale (spec "Price" →
   * Anatomy, part 2). `labels.sale` overrides it per instance.
   */
  salePrice: 'Sale price',
  /**
   * A `Price`'s visually hidden label before the compare-at amount when on sale (spec "Price" →
   * Anatomy, part 3). `labels.regular` overrides it per instance.
   */
  regularPrice: 'Regular price',
  /**
   * A `Price`'s "From" label for a product whose variants differ in price (spec "Price" →
   * Properties, `from` row). `labels.from` overrides it per instance.
   */
  from: 'From',
  /**
   * A `Price`'s visible label before a signed-in customer's own price, when it is below the list
   * price (`PriceProps.listPrice`, WS-2066). Never a sale's wording.
   */
  yourPrice: 'Your price',
  /** A `Price`'s visually hidden label before the struck-through list price beside "Your price". */
  listPrice: 'List price',
  /**
   * A `Price`'s line under a customer's own price: how far below the list price it is, a whole
   * percent rounded down. Never a bare "−X%" or a sale badge.
   */
  belowListPrice: (percent: number) => `${percent}% below list price`,
  /**
   * A `Price`'s unit-price line (spec "Price" → Anatomy, part 4): "$6.00 / 100 g" — this is the
   * separator and unit half, appended after the formatted per-unit amount.
   */
  perUnit: (per: string) => `/ ${per}`,
  /**
   * What a `Price` says in its live region while `revalidating` — a prerendered amount that is
   * still on screen, dimmed, while a fresher one is fetched. Its own sentence rather than the
   * generic `loading` above, because the two states are different news for a shopper: `loading`
   * means there is no price yet, this means the price shown may be a moment out of date.
   */
  updatingPrice: 'Updating price',
  /**
   * The `StockBadge` half of `updatingPrice` — the same state on the stock line. Two keys, not one
   * "Updating" with the noun spliced on: a locale's own wording for each need not share a stem,
   * and the two are announced separately.
   */
  updatingStock: 'Updating stock',
  /**
   * `Rating`'s one accessible sentence (spec "Rating" → Accessibility: "the wrapper has `role="img"`
   * and `aria-label="Rated 4.5 out of 5, 128 reviews"`"). `value` is the already-rounded rating.
   */
  rating: (value: number, count: number) =>
    `Rated ${value.toFixed(1)} out of 5, ${count} ${reviewsWord(count)}`,
  /** What a linked `Rating` reads after the value and count it shows: "4.5 128 reviews, rated 4.5 out
   * of 5" (spec "Rating" → Accessibility). The name then holds the visible text, WCAG 2.5.3. */
  ratedOutOf: (value: number) => `rated ${value.toFixed(1)} out of 5`,
  /** `Rating`'s no-reviews state (spec "Rating" → Variants, "No reviews" row): "count = 0 renders
   * the no-reviews state ... never '0.0'." Read as normal text, not an `aria-label`. */
  noReviews: 'No reviews yet',
  /**
   * `Rating`'s linked-variant visible count text (spec "Rating" → Anatomy, part 3: "'(128)' on
   * cards; '128 reviews' underlined when linked") — the one piece of `Rating`'s own text the task
   * API contract's two named keys (`rating`, `noReviews`) do not cover: the card form's `"(128)"` is a
   * literal parenthesised number with no word to pluralise, but the linked form's visible text is a
   * real English/Icelandic sentence fragment and so must come from `useMessages()` like every other
   * word this package renders.
   */
  reviewCount: (n: number) => `${n} ${reviewsWord(n)}`,
  /** The `SearchModal`'s field label. */
  searchTheShop: 'Search the shop',
  /** The `SearchBar`'s results-panel name, and the `SearchModal`'s. */
  searchSuggestions: 'Search suggestions',
  /** The heading of a search panel's product group. */
  searchProducts: 'Products',
  /** The heading of a search panel's collection group. */
  searchCollections: 'Collections',
  /** The heading of a search panel's articles-and-pages group. */
  searchJournal: 'Journal and help',
  /** The line under a search panel's "No results" title, above the suggestion chips. */
  searchAdvice: 'Check the spelling, or try one of these.',
  /** The `SearchModal`'s history group heading. */
  recentSearches: 'Recent searches',
  /** The `SearchModal`'s suggestions group heading. */
  popularSearches: 'Popular searches',
  /** Empties the search history (the spec's own row label). */
  clearRecent: 'Clear recent searches',
  /**
   * The live-region announcement after a search (spec "Search bar" -> Behaviour, Announcements:
   * 'announces "4 results for mer" (singular "1 result for mer")'). The query is optional: a
   * results count with nothing to name — a filtered list, a Search page heading — reads "4 results".
   */
  resultsCount: (n: number, query?: string) =>
    query === undefined || query === ''
      ? `${n} ${n === 1 ? 'result' : 'results'}`
      : `${n} ${n === 1 ? 'result' : 'results'} for “${query}”`,
  /**
   * The last row of a search results panel, which opens the full results page (spec "Search bar":
   * '"See all N results for “q”" is always the last row'). The query is optional, for a panel that
   * has none to show — the Search modal's own "See all n results" row.
   */
  viewAllResults: (n: number, query?: string) => {
    const count = n === 1 ? 'See 1 result' : `See all ${n} results`;
    return query === undefined || query === '' ? count : `${count} for “${query}”`;
  },
  /**
   * What a search control's live region says while a request for the current query is still out —
   * `SearchBar`/`SearchModal` announce this instead of a count (spec "Search bar" → Behaviour,
   * Announcements). Until a response for *that* query exists there is nothing to count, and
   * `noResultsFor` would be a wrong answer rather than an empty one — the same distinction the
   * `loading` and `none` panel views draw, in the channel a screen reader hears.
   */
  searchLoading: 'Searching…',
  /** The keyboard hint beside a search control. */
  shortcutHint: 'Press / to search',
  /** The `SearchModal`'s foot, first hint (spec "Search modal" → Anatomy, item 6: "↑↓ to move").
   *  Read after a key-cap pair, `aria-hidden` alongside it — screen readers get the combobox
   *  semantics instead (spec → Accessibility). */
  searchMoveHint: 'to move',
  /** The `SearchModal`'s foot, second hint ("↵ to open"). */
  searchOpenHint: 'to open',
  /** The `SearchModal`'s foot, third hint ("esc to clear or close"). */
  searchEscHint: 'to clear or close',
  /** The label of an error region. */
  error: 'Error',
  /** `EmptyState`'s built-in "Try again" button (`variant="error"`, no `actions` slot given). */
  tryAgain: 'Try again',
  /**
   * The error summary's own line in the `./vee-validate` entry's `Form` (spec "Form layout" ->
   * States, Invalid on submit: "Long forms add an error summary alert at the top ... that lists a
   * link to each error"). The links below it are the messages themselves, so this one only has to
   * say how many there are.
   */
  formErrors: (n: number) =>
    n === 1 ? 'There is 1 problem with this form' : `There are ${n} problems with this form`,
  /**
   * `AvatarGroup`'s one accessible sentence (spec "Avatar" → Accessibility: "A group gets one
   * name: `role="group"`, `aria-label="Makers: Ingrid, Tomas, Maya and 4 more"`"). `names` is the
   * visible avatars' own names, in order; `more` is however many more people the group holds
   * beyond those — `0` when every person in the group already has a visible avatar, in which case
   * the sentence is just `label` plus the plain conjunction list with nothing appended.
   */
  avatarGroup: (label: string, names: string[], more: number) => {
    const items = more > 0 ? [...names, `${more} more`] : names;
    return `${label}: ${formatConjunctionList(items, 'en-US')}`;
  },
  /** A `FeatureCard`'s default link cue when linked (spec "Feature card" → Properties, `cue` row:
   * default `"Learn more"`). `cue` overrides it per instance. */
  learnMore: 'Learn more',
  /** `Breadcrumb`'s landmark name (spec "Breadcrumb" → Accessibility: `<nav aria-label=
   *  "Breadcrumb">`). */
  breadcrumbLabel: 'Breadcrumb',
  /**
   * `Breadcrumb`'s ellipsis button (spec "Breadcrumb" → Accessibility: `<button type="button"
   * aria-label="Show 3 more levels">`, "the count is the number of hidden levels"). `n` is always
   * the number of collapsed middle items, so the same rule reads "Show 1 more level" for a single
   * hidden level rather than the spec's own three-level example.
   */
  showMoreLevels: (n: number) => (n === 1 ? 'Show 1 more level' : `Show ${n} more levels`),
  /** `NavMenu`'s landmark name, the default for its `ariaLabel` prop. */
  navMenuLabel: 'Main',
  /** `NavMenu`'s narrow-screen menu button. */
  navMenuOpen: 'Menu',
  /** The name of the drawer `NavMenu`'s menu button opens. */
  navMenuDrawer: 'Menu',
  /** The link to a top-level entry's own page, first in its panel. */
  navMenuOverview: (label: string) => `${label}: overview`,
  /** `Pagination`'s `<nav>` accessible name (spec "Pagination" → Accessibility:
   *  `<nav aria-label="Pagination">`), the default for its `ariaLabel` prop. */
  pagination: 'Pagination',
  /**
   * `Pagination`'s previous control, in both forms: the numbered form's visible "Previous page"
   * link text and the compact form's icon-only `aria-label`. The design spec's own anatomy gives
   * the numbered form a shorter visible "Previous" — this package uses the one fuller phrase for
   * both, rather than a second, unspecified sentence for the compact icon-only arrow (see the
   * README's Deviations entry).
   */
  previousPage: 'Previous page',
  /** `Pagination`'s next control — see `previousPage` above. */
  nextPage: 'Next page',
  /**
   * A `Pagination` page link's accessible name (spec "Pagination" → Accessibility: `aria-label="Page
   * 7"`; the current one `aria-label="Page 6, current page"`). One message, not two: `current`
   * defaults to `false`, so `pageN(7)` and `pageN(6, true)` share a single translatable sentence
   * rather than a second key existing only to append four words.
   */
  pageN: (n: number, current = false) => (current ? `Page ${n}, current page` : `Page ${n}`),
  /**
   * `Pagination`'s compact-form status (spec "Pagination" → Anatomy, part 6: "Page 2 of 12"). Not
   * one of the message keys the API contract names explicitly, but the compact form has no other way
   * to say it: unlike `pageN`, the sentence needs the total baked in, and generating it from two
   * separate calls would leave "of" untranslated. Recorded under the README's Deviations entry.
   */
  pageOfTotal: (page: number, total: number) => `Page ${page} of ${total}`,
  /**
   * `LoadMore`'s live status (spec "Pagination" → Anatomy, part 7: "Showing 24 of 96 products").
   * `noun` is the caller's own word (the `noun` prop), already declined for this sentence — the
   * same shape `QuantityStepper`'s `unit` prop follows.
   */
  showingOf: (shown: number, total: number, noun: string) => `Showing ${shown} of ${total} ${noun}`,
  /** `LoadMore`'s button label (spec "Pagination" → Anatomy, part 9). */
  loadMore: 'Load more',

  /* --------------------------------------------------------------- Filter panel */

  /** The `FilterPanel` head's visible title (spec "Filter panel" → Properties, `title`). */
  filterPanelTitle: 'Filters',
  /** The `<form>`'s accessible name (spec → Properties, `label`). */
  filterPanelLabel: 'Product filters',
  /**
   * The head's reset button, and the drawer foot's (spec → Anatomy item 1). Deliberately not the
   * plain `clear` above, which is a field's own "Clear": this one empties every facet at once, and
   * the spec gives it these two words.
   */
  filterPanelClearAll: 'Clear all',
  /** The applied-chip list's accessible name (spec → Accessibility: 'a list labelled "Active
   *  filters"'). */
  filterPanelApplied: 'Active filters',
  /**
   * An applied chip's remove button (spec → Accessibility: 'each remove button is labelled "Remove
   * filter Colour: Brown"'). Both halves are named, because a chip reads "Brown" and a shopper
   * with four chips has to hear which facet each one belongs to.
   */
  filterPanelRemoveFilter: (facet: string, value: string) => `Remove filter ${facet}: ${value}`,
  /** The button under a truncated list (spec → Anatomy item 5). `n` is the facet's *whole* count,
   *  not the hidden remainder — the spec's own "Show all 12" on a list of twelve. */
  filterPanelShowAll: (n: number) => `Show all ${n}`,
  /** The same button once the list is open (spec → Behaviour: "changes to **Show fewer**"). */
  filterPanelShowFewer: 'Show fewer',
  /** A long list's search field, its accessible name (spec → Accessibility: 'labelled "Search
   *  material values"'). */
  filterPanelSearchLabel: (facet: string) => `Search ${facet} values`,
  /** The same field's placeholder (spec → Accessibility: 'placeholder "Search material"'). */
  filterPanelSearchPlaceholder: (facet: string) => `Search ${facet}`,
  /**
   * One value's whole accessible name: its label and what it would leave (spec → Accessibility:
   * '"Sweaters, 18 products"', '"Brown, 9 products"'). One sentence rather than a visible number
   * with hidden words around it, so a translation can put the count where its own grammar wants it.
   */
  filterPanelValueName: (label: string, count: number) =>
    `${label}, ${count} ${count === 1 ? 'product' : 'products'}`,
  /**
   * A size tile's accessible name, which names its size system as well (spec → Accessibility:
   * '"Knitwear M, 14 products"'). A size on its own is ambiguous the moment a store sells two
   * systems — "42" is a shoe and a sock.
   */
  filterPanelSizeName: (system: string, label: string, count: number) =>
    `${system} ${label}, ${count} ${count === 1 ? 'product' : 'products'}`,
  /** Appended to a value nothing is left for (spec → Accessibility: '", none available"'). Include
   *  the leading comma and space: the component renders it verbatim after the name above. */
  filterPanelNoneAvailable: ', none available',
  /**
   * Said of a value ticked because its parent is, not because it is a filter of its own — the
   * request carries the parent's value and the platform expands it. Said out loud because a
   * ticked, disabled box with no explanation reads as a dead end. The leading space is the
   * component's to add, not this string's.
   */
  filterPanelImpliedBy: (parent: string) => `included in ${parent}`,
  /** Names the nested rows under one value (spec: a real grouping, and no extra tab stop). */
  filterPanelUnder: (parent: string) => `Under ${parent}`,
  /** The link under a size facet's tiles (spec → Anatomy item 9). */
  filterPanelSizeGuide: 'Size guide',
  /** The visible label of a range facet's lower field (spec → Anatomy item 12). */
  filterPanelMin: 'Min',
  /** The upper one. */
  filterPanelMax: 'Max',
  /**
   * Appended to a range facet's **maximum** thumb while it sits at the facet's own limit (spec →
   * Behaviour: 'the top thumb at the maximum adds " or more" ("$240 or more")'). Above the
   * catalogue's highest value there is nothing left to exclude, and "$240" would claim otherwise.
   * Include the leading space: the component appends it to the formatted number verbatim.
   */
  filterPanelOrMore: ' or more',
  /** The drawer foot's apply button (spec → Anatomy item 14: "**Show N products**"). */
  filterPanelShowResults: (n: number) => (n === 1 ? 'Show 1 product' : `Show ${n} products`),
  /**
   * The same button before any count has arrived. The drawer's number is the owning block's own
   * pending-count read, which a panel mounted ahead of it does not have yet — and a button that
   * said "Show 0 products" while the read was in flight would be a number nobody can trust.
   */
  filterPanelShowProducts: 'Show products',

  /** `SiteForm`'s submit button. The field messages below are the platform's own `422` wording. */
  formSubmit: 'Send',
  /** The submit button's accessible name while the submission is on its way. */
  formSubmitting: 'Sending',
  formLoading: 'Loading the form…',
  formLoadFailed: 'This form can’t be shown right now.',
  formRequired: 'This field is required.',
  formRequiredCheckbox: 'Tick this box to continue.',
  formInvalidEmail: 'Enter a valid email address.',
  formInvalidNumber: 'Enter a number, for example 12 or 3.5.',
  formInvalidUrl: 'Enter a full web address starting with http:// or https://.',
  formInvalidOption: 'Choose one of the options.',
  formInvalidFormat: 'Check the format of this value.',
  formTooShort: (min: number) =>
    `This is too short (at least ${min} ${min === 1 ? 'character' : 'characters'}).`,
  formTooLong: (max: number) =>
    `This is too long (at most ${max} ${max === 1 ? 'character' : 'characters'}).`,
  /** A `date` field's answer before the earliest day it takes; `date` is that day, written out. */
  formDateTooEarly: (date: string) => `Choose ${date} or a later day.`,
  /** A `date` field's answer before the day in another field, by that field's label. */
  formDateBefore: (field: string) => `Choose the same day as in “${field}”, or a later one.`,
  /** A refusal the platform sent no message for. */
  formRefused: 'Check your answers and try again.',
  formRateLimited: 'Too many attempts. Wait a minute and try again.',
  formTooLarge: 'That is more than the form can take. Shorten your answers and try again.',
  formUnavailable: 'The form could not be sent just now. Try again in a minute.',
  formSpamCheckRequired: 'Complete the spam check and try again.',
  formSpamCheckFailed: 'The spam check could not load. Reload the page and try again.',
  formSuccessTitle: 'Thank you',
  /** A subscribing form's success: the address is confirmed from an email. */
  formPendingTitle: 'Check your inbox',
  formPendingMessage: 'We sent you an email. Open the link in it to confirm.',
  /**
   * `StepIndicator`: what a screen reader hears, in brackets after a step's label, for a step
   * before the current one. The current step says so with `aria-current="step"`, so it has no
   * message of its own.
   */
  stepCompleted: 'completed',
  /** `StepIndicator`: the same, for a step after the current one. */
  stepNotStarted: 'not started',
  /** `Autocomplete`: the accessible name of the list of suggestions under the field. */
  suggestions: 'Suggestions',
  /**
   * `PhoneInput` (`@eldrajs/ui/phone`): the country button's accessible name, the chosen country
   * and its dialling code ("Country: Iceland, +354").
   */
  phoneCountry: (name: string, code: string) => `Country: ${name}, ${code}`,
  /** `PhoneInput`: the country list's accessible name. */
  phoneCountryList: 'Country',
  /** `PhoneInput`: the search field over the country list, its placeholder and its name. */
  phoneSearch: 'Search country or code',
  /** `PhoneInput`: the heading over the `preferredCountries`. */
  phoneSuggested: 'Suggested',
  /** `PhoneInput`: the heading over every other country. */
  phoneAllCountries: 'All countries',
  /** `PhoneInput`: the country list's empty state while a search is showing. */
  phoneNoMatch: (query: string) => `No country matches “${query}”.`,
  /** `phoneRule`: the number is not one the chosen country has. `country` is its localised name. */
  phoneInvalid: (country: string) => `Enter a valid phone number for ${country}.`,
  /** `phoneRule`: the same, when no country is known for the number. */
  phoneInvalidNumber: 'Enter a valid phone number.',
  /** `AddressFields`: the country's label. */
  addressCountry: 'Country',
  /** `AddressFields`: the street and house's label. */
  addressStreet: 'Address',
  /** `AddressFields`: the postcode's label. */
  addressPostcode: 'Postcode',
  /** `AddressFields`: the town's label. */
  addressCity: 'Town',
  /** `AddressFields`: the credit under the address suggestions, which the register's terms require. */
  addressSource: 'Based on information from HMS',
  /** `FieldUnitInput` and `FieldCurrencyInput`: the text in the field cannot be read as a number. */
  amountNotANumber: 'Enter a number.',
  /** The same, for a fraction in a field that takes whole numbers (a currency without decimals). */
  amountNoDecimals: 'Enter a whole number.',
  /** `DateCalendar`: the button that shows the month before. */
  datePickerPreviousMonth: 'Previous month',
  /** `DateCalendar`: the button that shows the month after. */
  datePickerNextMonth: 'Next month',
  /** `DateCalendar`: the month button and the month grid's accessible name. */
  datePickerChooseMonth: 'Month',
  /** `DateCalendar`: the year button and the year grid's accessible name. */
  datePickerChooseYear: 'Year',
  /**
   * `DateCalendar` in `week` mode: a week's accessible name, from its first and last day already
   * written in the locale ("18" and "24 January 2027"). `weekStatus` is added after a comma.
   */
  datePickerWeek: (first: string, last: string) => `${first} to ${last}`,
  /** `DateCalendar` in `week` mode: added to the chosen week's name, after a comma. */
  datePickerWeekSelected: 'selected',
  /** `DateCalendar` in `week` mode: added to the name of the week today is in, after a comma. */
  datePickerThisWeek: 'this week',
  /** `DateCalendar` and `DatePicker`: the button that closes a month, year or time view. */
  datePickerBackToCalendar: 'Back to calendar',
  /** `DatePicker` with `time`: the button under the calendar that shows the time. */
  datePickerOpenTime: 'Choose a time',
  datePickerKeyboardHint: 'Alt+Down arrow to choose from the calendar.',
  datePickerTimeKeyboardHint: 'Alt+Down arrow to choose a time.',
  /** `DatePicker`: the time view's accessible name, and the popup's in `time` mode. */
  datePickerTime: 'Time',
  /** `DatePicker`'s time view: the hour button and the hour grid's accessible name. */
  datePickerHour: 'Hour',
  /** `DatePicker`'s time view: the minute button and the minute grid's accessible name. */
  datePickerMinute: 'Minute',
  /** `DatePicker`'s time view: the button that adds an hour. */
  datePickerNextHour: 'Next hour',
  /** `DatePicker`'s time view: the button that takes an hour off. */
  datePickerPreviousHour: 'Previous hour',
  /** `DatePicker`'s time view: the button that adds a minute step. */
  datePickerNextMinute: 'Next minute',
  /** `DatePicker`'s time view: the button that takes a minute step off. */
  datePickerPreviousMinute: 'Previous minute',
  /** `DatePicker`'s time view: the button that closes the hour or minute grid. */
  datePickerBackToTime: 'Back to time',
  /**
   * `DatePicker`'s empty field: the letters for the day, the month and the year, one per digit and
   * separated by spaces, in that order whatever the locale writes them in.
   */
  datePickerDateLetters: 'dd mm yyyy',
  /** `DatePicker`'s empty field: the letters for the hour and the minutes, separated by a space. */
  datePickerTimeLetters: 'hh mm',
  /** `DatePicker`: the button that opens the calendar. */
  datePickerOpenCalendar: 'Open calendar',
  /** `DatePicker`: the calendar popup's accessible name. */
  datePickerDialog: 'Choose a date',
  /** `DatePicker` with `autoApply: false`: the button that applies the dates picked. */
  datePickerApply: 'Apply',
  /** `DatePicker` with `autoApply: false`: the button that closes without applying them. */
  datePickerCancel: 'Cancel',
  /** `DatePicker` in `range` mode: the start field's label. */
  datePickerStart: 'Start date',
  /** `DatePicker` in `range` mode: the end field's label. */
  datePickerEnd: 'End date',
  /** `FieldDatePicker`: the error while typed text is not a date. */
  datePickerInvalid: 'Enter a valid date',
  /** `FieldDatePicker`: the error for a readable date outside `min`/`max`. */
  datePickerOutOfRange: 'This date is not allowed',
  /**
   * The `./vee-validate` entry's rules (`defineValidationRules`), one message per rule. A field
   * changes one for itself with `ruleMessages`; these change them for every field. The field's
   * label is beside the message, so no message names it.
   */
  ruleRequired: 'This field is required.',
  ruleEmail: 'Enter a valid email address.',
  /** `min:length`, in characters. */
  ruleMin: (length: number) =>
    `Enter at least ${length} ${length === 1 ? 'character' : 'characters'}.`,
  /** `max:length`, in characters. */
  ruleMax: (length: number) =>
    `Enter no more than ${length} ${length === 1 ? 'character' : 'characters'}.`,
  /** `min_value:min`. `min` is the number as the locale writes it. */
  ruleMinValue: (min: string) => `Enter ${min} or more.`,
  /** `max_value:max`. */
  ruleMaxValue: (max: string) => `Enter ${max} or less.`,
  /** `between:min,max`. */
  ruleBetween: (min: string, max: string) => `Enter a number from ${min} to ${max}.`,
  /** `numeric`: digits only. */
  ruleNumeric: 'Enter digits only.',
  ruleInteger: 'Enter a whole number.',
  /** `decimal` with no limit on the decimal places. */
  ruleDecimal: 'Enter a number.',
  /** `decimal:decimals`. */
  ruleDecimalPlaces: (decimals: number) =>
    `Enter a number with no more than ${decimals} decimal ${decimals === 1 ? 'place' : 'places'}.`,
  ruleRegex: 'Check the format of this value.',
  /** `length:length`. */
  ruleLength: (length: number) =>
    `Enter exactly ${length} ${length === 1 ? 'character' : 'characters'}.`,
  /** `digits:length`. */
  ruleDigits: (length: number) => `Enter ${length} ${length === 1 ? 'digit' : 'digits'}.`,
  ruleOneOf: 'Choose one of the options.',
  ruleNotOneOf: 'This value is not allowed.',
  ruleConfirmed: 'The two entries do not match.',
  ruleUrl: 'Enter a valid web address.',
};

/**
 * Every message a component can emit. A consumer overrides any subset of it,
 * per component (the `messages` prop) or app-wide
 * (`provideEldraUiMessages`).
 */
export type UiMessages = typeof enUS;
