# @eldrajs/ui changelog

Hand-maintained: every change a consumer can see gets a line under Unreleased in the same change.
Release-please writes the generated notes from commit messages and does not replace this.

## Unreleased

### Action needed

- **A form on a light card inside a coloured section (WS-2675).** A light card inside a `primary` or `accent` section that sets no text colour of its own needs `data-section="none"` (enough alone) or a text colour. Its form labels, legends and help texts were readable before, in the page's own colours; they now take the text colour the card inherits, which is the section's light one, about 1 to 1 on the card.

### Added

- `ProductCard`: `product.facts`, short ready-to-print facts drawn as a quiet list after the price (parts `facts` and `fact`).
- **One gap between sections on a site, as in the editor (WS-2673).** The utilities' section spacing now also applies between the `[data-eldra-block]` wrappers a site draws: two sections on the same background share one gap, past a block that drew nothing, and blocks side by side in a layout keep their own.
- **`SiteForm` draws dates, help texts and limits, and fills in a first answer (WS-2670).** A `date` field is a `DatePicker` bounded by the merchant's earliest day and by the date field it follows; a number is held to its `min` and `max`; `helpText` is shown under its field (part `help`); a field marked for it starts on the address's query, or on the page's title through the new `pageTitle` prop. New messages `formDateTooEarly` and `formDateBefore`, in English and Icelandic. A link on the same page fills a marked field in too, never over what the visitor typed. `useSiteForm` takes `pageTitle` and answers `setReadable`.
- **`SiteForm` draws a field type it does not know as a text field (WS-2670)**, where the whole form was refused. Every control in it now writes dates in the form's own `locale`, and a press on Send always shows why a field is refused.
- **`DatePicker`'s typed date is read again when `min` or `max` moves (WS-2670)**, so a date refused for being out of range is taken once it is in it.
- **`DatePicker` takes `region` (WS-2047)**: the locale dates are typed and shown in (the order of day, month and year and the separator), apart from `locale`, which now names only the calendar's months and weekdays. It defaults to `locale`, so a picker that sets neither, or only `locale`, is unchanged. `locale="en-US" region="is-IS"` shows `14.12.2026` with December in the calendar. `FieldDatePicker` takes it too.
- **`DateCalendar` picks weeks (WS-2302).** `mode="week"` picks a whole week, by `weekStart`, with one press on any of its days or Enter or Space: `v-model:range` and `rangeSelect` give `[first day, last day]`. The week is one band under the pointer, in focus and chosen, the neighbouring months' days in it included; a week two shown months share shows in both with one tab stop. Up and Down (and Left and Right) move a week, Page Up and Page Down a month, Home and End to the month's first and last week. A week that `min` or `max` cuts cannot be picked. A week is named in the locale, with whether it is chosen or the current one ("18 to 24 January 2027, selected, this week"), through the new `datePickerWeek`, `datePickerWeekSelected` and `datePickerThisWeek` messages, in English and Icelandic.
- **`DateCalendar`'s `weekStatus` slot and prop (WS-2302).** The slot (`{ first, last, selected }`) ends each week's row with content of your own, such as a status dot, in a column the weekdays and the loading placeholder keep to, in every mode. The prop, `(first, last) => string`, is its text alternative for a screen reader: give it whenever the slot is filled. `classes` takes `week` and `weekStatus`, and `DateCalendarWeekStatusSlotProps` is exported. A calendar that uses neither is unchanged.
- **`DateCalendar` marks dates (WS-2302).** `markedDates`, a map by ISO date or a function from one, to `{ label, tone? }`, draws a date bold in the danger colour (`tone: 'neutral'` in the text's), such as a public holiday; on the chosen day or week it is underlined in that fill's text colour. The label is the date's title and is read with the date, or with its week. `DateCalendarMark`, `DateCalendarMarkTone` and `DateCalendarMarkedDates` are exported. No dates ship with the package.
- **`SegmentedControl` (WS-2565)**: one choice out of a few, drawn as joined buttons over native radios. `options` take an optional `icon` and `disabled`; `size` is `md` or `sm`; `fill` gives every option an equal share; `iconOnly` shows the icons and keeps the labels as names. `ariaLabel` is required.
- **`Menu` and `MenuItem` (WS-2565)**: a list of actions on your own button, built on `Popover`, with the arrow keys, `Home`, `End`, `Escape` and `Tab`. An item has a `label`, an optional `icon`, `tone="danger"` and `disabled`, and emits `select` once the menu has closed and focus is back on the button.
- **`ProgressBar` (WS-2565)**: a horizontal bar of `value` against `max`, in four tones, named by `ariaLabel`, with `valueText` read in place of the percentage.
- **`Expand` (WS-2565)**: animates the height of one element shown with `v-if` or `v-show`, on the shared duration and easing tokens, and not at all under reduced motion.
- **`Notice` takes `closable` (WS-2565)**: a close button, the `close` part, that emits `close`. The notice stays until its parent removes it. `messages.close` names the button. Off by default, and a notice without it is unchanged, except that a page whose only message-reading component is `Notice` now downloads the shared message code too (about 2 kB to about 16 kB for a `Notice`-only import).
- **`ChipGroup` takes `multiple` and `required` (WS-2565)**: `:multiple="false"` holds one choice, as a `radiogroup` of `radio` chips with one tab stop and the arrow keys, and `modelValue` stays a `string[]`. `required` keeps the selected chip from being cleared. `multiple` defaults to `true`, so a group that sets neither is unchanged. `ChipGroupEntry` is exported.

### Fixed

- **`ProductCard`'s photo zooms on hover with `transform` and no longer with `scale` (WS-2705)**, so a card whose image has a zoom of its own through `transform` zooms once. To turn the zoom off, set `transform: none` (`transform-none`) on the image through the `media` part; `scale-none` no longer does.
- **A form can be read on a `primary` or `accent` section (WS-2675).** Labels, legends, the required mark, a form's heading and `SiteForm`'s success title take the colour of the text around them, and "(optional)", help texts, counters, hints and descriptions the same at 90%; an error sits on a chip of the page's background, without moving anything. They were drawn in the page's `text`, `muted` and `danger` (1.08 to 2.6 to one in the default colours). Nothing changes on any other ground. A light card of your own inside such a section that sets its own text colour is readable without a marker, and its labels are then in that colour, not the page's. One that sets none needs a change: see Action needed. A pair of `primary` and `primary-contrast` (or `accent` and `accent-contrast`) under about 5.3 to one puts the 90% texts under 4.5.
- **The nearest `data-section` decides, at any depth in use (WS-2675).** A coloured panel inside a light card, a `Dialog` or a `Drawer` over a coloured section is inverted again, down to three coloured grounds inside each other. `Dialog`, `Drawer` and `Popover`'s panel carry `data-section="none"` themselves, so a button or a price in one is not inverted for the section behind it. See "Coloured sections" in the README.
- **A linked `Rating` is named by what it shows (WS-2675).** "4.5 126 reviews, rated 4.5 out of 5", with the last part for screen readers only, in place of an `aria-label` without the visible text (WCAG 2.5.3). New message `ratedOutOf`, in English and Icelandic. **For translators:** an app with its own messages adds `ratedOutOf` (in vue-i18n, `ratedOutOf` with `{value}`). Until it does, the link reads the app's own `rating` sentence, never English beside it.
- **The first press on a form's button is never lost (WS-2669).** Pressing Send while a field had focus validated that field as it was left, and its message, appearing or going, moved the button before the press was let go of, so the browser sent no click and nothing happened. Every `Field*` now waits for the press to end before it validates on blur or changes its message, with a mouse and by touch; leaving a field with the keyboard validates at once, as before.
- **`Popover` keeps focus when its parent closes it (WS-2565).** Setting `v-model` to `false` while focus is inside the panel returns it to the trigger. Before, it fell to the page's `<body>`. Focus outside the panel is still left alone, and so is all focus with `returnFocus` off.
- **A selected `Chip` stands out in forced colours (WS-2565).** It takes the system's highlight colours. Before, it looked the same as an unselected one.
- **`DatePicker` reads a typed date as it was typed (WS-2498).** Three ways of typing over a date gave another one. A separator typed after a full segment, which had already moved on by itself, skipped the next: `30.06.2027` over `24.12.2026` left `30.12.27yy`. It now does nothing there, and neither does the space in `3. 6. 2027`. A whole date typed with a later segment selected (a click on the empty end of the field, or coming back to a date left half typed) went into that segment twice, so `30062027` on the year gave 2027 with the old day and month; it is now read from the first segment, in every locale order, with a time, and in a range. And a value that came back late from the parent replaced what was being typed; it now waits. In a range with no end yet, typing only the year of a complete start keeps focus there, where it used to jump to the end; the keyboard is otherwise unchanged.
- **A list in a dialog inside a focusable container picks the row you click (WS-2274).** A `Select` or `MultiSelect` whose dialog sat inside an element that can take focus (a tab panel with `tabindex="0"`) closed on a press on a row and picked nothing: the panel let the press move focus to that container. It now lets a press through only for its own controls (the search field, Clear, Done).

## 0.3.45 — 2026-12-14

### Added

- **The kit's own validation rules, and fields that read their shape from `rules` (WS-1954).** `defineValidationRules()` in `./vee-validate` registers `required`, `email`, `min`, `max`, `min_value`, `max_value`, `between`, `numeric`, `integer`, `decimal`, `regex`, `length`, `digits`, `one_of`, `not_one_of`, `confirmed` and `url` with vee-validate, under `@vee-validate/rules`' names and parameters, so `rules="required|email|max:254"` means what it means in Eldra Studio, with no new dependency (`decimal:decimals,separator` is vee-validate 2's). Every rule but `required` and `confirmed` passes an empty value, and a bound left `undefined` (`{ max: field.maxLength }` with no maximum) bounds nothing. `email` is deliberately more permissive than `@vee-validate/rules`' ASCII pattern: it takes what the platform's Go `net/mail` takes, so `jón@dæmi.is`, `anna@hús.is` and `a@b.c` pass, and refuses what it refuses. A failed rule is written by the field in its own locale from new messages, in English and Icelandic: `ruleRequired`, `ruleEmail`, `ruleMin`, `ruleMax`, `ruleMinValue`, `ruleMaxValue`, `ruleBetween`, `ruleNumeric`, `ruleInteger`, `ruleDecimal`, `ruleDecimalPlaces`, `ruleRegex`, `ruleLength`, `ruleDigits`, `ruleOneOf`, `ruleNotOneOf`, `ruleConfirmed` and `ruleUrl`; a field's `ruleMessages` (`{ required: '…' }`) words one rule its own way, and the `Form`'s summary, `errors` slot prop and `invalid` event carry the words. A `Field*` whose `rules` (a string or an object) name `required` shows the `FieldWrapper`'s `*` and sets native `required` on its control with no `required` prop, which stays for compatibility and is marked `@deprecated` on every `Field*`; a `max` sets `maxlength` on `FieldInput`, `FieldTextarea` and `FieldAutocomplete`. `FieldWrapper` takes a control's report on the new `FIELD_REQUIRED_KEY`, and a new `requiredMark` prop says whether the `*` is drawn: unset it follows whether the field is required, and `false` keeps it off a one-field sign-up while the field stays required. `ruleMessage`, `rulesRequire`, `rulesMaxLength` and `VALIDATION_RULES` are exported for code of your own. A field's `rules` may be a list mixing named rules with functions (`[{ required: true, max: 32 }, isPostcode]`), run in order until one fails (`FieldRules`). `Form` takes `focusOnInvalid` (default `true`; `false` leaves focus to an `invalid` handler that moves it itself), `summary` (default `true`; `false` lists no fields in error above a one-field form) and `formErrors`, the server's messages about the form as a whole, shown in the summary box.
- **`FieldAddressFields` (WS-1954)**, in `./vee-validate`: `AddressFields` bound to a `Form`, its country, street, postcode and town each a field at its own path (`names`), with its own `rules` and `ruleMessages`. Its values, messages and `*` are the form's and the rules', so it takes no models, `errors` or `required`; the autofill writes the postcode and the town into the form. The same layout, parts, `data-testid`s and `autocomplete` tokens as `AddressFields`, labelled from the same `address*` messages in English and Icelandic. `FieldAddressFieldsProps` is exported.

### Fixed

- **`Form`'s `formErrors` may repeat a message (WS-1954).** The summary keyed each message by its text, so two equal messages collided and a later change to the list could leave a stale one on screen; they are keyed by position now.
- **A bare `max` in `rules` sets no `maxlength` (WS-1954).** `rulesMaxLength` read `rules="max"` as 1, so the control took one character while the rule bounded nothing; it now reads only a number.
- **A function in a `rules` list that answers something truthy other than `true` passes only itself (WS-1954).** The rules after it still run; such an answer used to pass the whole list, so a named rule after it never refused.
- **`Field*` components no longer turn an unset boolean into `false` (WS-1954).** Vue casts an absent boolean prop to `false`, so `FieldInput`, `FieldAutocomplete`, `FieldTextarea`, `FieldCheckbox`, `FieldSelect`, `FieldMultiSelect`, `FieldRadioGroup`, `FieldUnitInput`, `FieldCurrencyInput`, `FieldSearchBar` and `FieldPhoneInput` handed their control `required: false` and the like, which overrode the control's own default and the `FieldWrapper`'s `required`: a field in a required wrapper was not required, a number field lost its numeric keypad (`inputmode`), a search field its clear button, a `FieldSelect` or `FieldMultiSelect` its teleported panel, `FieldSearchBar` its `/` shortcut and recent searches, `FieldPhoneInput` its example placeholder. Each is now left to the control. `CurrencyInput` had the same defect for `required` and `invalid`, so one in an invalid or required `FieldWrapper` was neither. `Form` now renders `novalidate`, as `FormLayout` does by default: it did not, so a browser could stop a submit with its own bubble before the form's messages ran.

## 0.3.44 — 2026-12-14

### Added

- A popup in a modal `<dialog>` is placed against the dialog, in the top layer, rather than against the page behind it: one opened deep in a long page was drawn far below its control. `useOverlay` no longer sends focus back to the trigger when it left the control itself for nowhere, only when it dropped out of the panel.
- Popover panels (`animate-eldra-popover-in`) transition no property, so a position written as the page scrolls lands at once; only the entrance animates.
- A popover panel teleported to `body` (`Select`, `MultiSelect`, `SearchBar`, `Autocomplete`, `Popover`, `DatePicker`) is positioned in the document once placed, so the page's own scrolling carries it with its control frame for frame; as a `fixed` panel it trailed a wheel or trackpad scroll by a frame and snapped back. It is `fixed` until its first position is known, and in a modal `<dialog>` or a teleport target of your own, as before. `useFloating` takes `open` and returns `isPositioned`; its `strategy` may be a ref or getter.
- `useFloating` and `usePopover` take `keepInView` (a ref or getter is followed; the panel slides over its control but never leaves it, so it follows a control that scrolls away): a panel taller than the room on either side of its control slides back into the viewport, over the control if it has to, instead of running off the edge. Off by default; `DatePicker`'s calendar turns it on (WS-1995).
- **`DatePicker` and `DateCalendar` (WS-1995).** A date field with no date library, with the look and the interactions of Eldra Studio's date picker: a date, a date and time (`time`), a range (`mode: 'range'`) or a time of day alone (`mode: 'time'`, an `HH:mm` string). Each date is one `Input` split into segments in the locale's order (`dd.mm.áááá`, `mm/dd/yyyy hh:mm`): focus selects a segment, Left and Right move between them, Up and Down step the one selected (stopping at `min` and `max`), digits fill it and move on, Backspace empties it; the value is written once every segment is filled, or when the field is left or Enter is pressed, and a paste is read whole (`13.12.2026` in Icelandic, a pasted ISO date in any locale). Focusing the field (`openOnFocus`, default `true`), the calendar button at its start (a clock in `time` mode) or Alt+Arrow Down opens the panel in a popup under the field it came from (into a modal `<dialog>` the field sits in; Escape closes the popup and not the dialog, with focus back on the field; `Tab` from the panel's last stop closes it and moves on past the picker, never to the page): `DateCalendar`, then with `time` a clock that lays the time view over it (hours and minutes, each with steps up and down and a grid of every hour or every five minutes, or `minuteStep`), then Cancel and Apply wherever a pick does not finish the value (`autoApply: false`, and in a popup a date and time or a time alone), the panel holding its picks until Apply. A polite live region says the months in view when they change. Alt+Arrow Down in a field moves focus into the panel and Alt+Arrow Up in the panel closes it, which each field's hidden description says (`datePickerKeyboardHint`, `datePickerTimeKeyboardHint`). `inline` renders the panel alone, with no field. A range is two labelled fields, side by side or stacked in a narrow container, the end disabled until there is a start. `min`, `max`, `weekStart`, `months`, `minuteStep`, `clearable`, `readonly`, `disabled`, `loading`, `name`, and the `FieldWrapper`'s id, description, invalid and required state. The value keeps the type it was given (a `Date` or an ISO string), else follows `valueFormat` (`'date'` or `'iso'`); a partial range is `[start, null]`. Typed text that cannot be read, or is out of `min`/`max`, marks the field invalid and changes nothing; `update:valid` (a boolean, on every change and once on mount) says so, as `UnitInput`'s does, and the exposed `isValid` and `invalidReason` (`'notADate'` or `'outOfRange'`) say why. The text is dropped when the same date is picked, applied or cleared in the panel, when the parent writes the value again (even the same date, though not the picker's own write coming back, so a range's other end keeps its text), and on the exposed `reset()`. `DateCalendar` is the calendar on its own, bound with `v-model` (single) or `v-model:range` (range) beside its `select` and `rangeSelect` events: bordered previous and next buttons, the short month and the year as buttons that lay a month grid or a scrolling year grid over the days, two-letter weekdays, and the neighbouring months' days drawn muted; it takes `CalendarDate`s (`{ year, month, day }`), never a `Date` or a string. Today is the browser's: the server marks no day as today, and a calendar with no date to show renders its days once mounted. `parseDateText` and `formatDateText` are the field's reading and writing, with the `CalendarDate`, `CalendarDateRange`, `TimeOfDay`, `DateValue`, `DateRangeValue`, `DatePickerProps`, `DatePickerPart`, `DatePickerInvalidReason`, `DateCalendarProps` and `DateCalendarPart` types. New messages, in English and Icelandic: `datePickerOpenCalendar`, `datePickerDialog`, `datePickerApply`, `datePickerCancel`, `datePickerStart`, `datePickerEnd`, the calendar's `datePickerPreviousMonth`, `datePickerNextMonth`, `datePickerChooseMonth`, `datePickerChooseYear` and `datePickerBackToCalendar`, the time view's `datePickerOpenTime`, `datePickerTime`, `datePickerHour`, `datePickerMinute`, `datePickerNextHour`, `datePickerPreviousHour`, `datePickerNextMinute`, `datePickerPreviousMinute` and `datePickerBackToTime`, the empty field's letters `datePickerDateLetters` and `datePickerTimeLetters`, and the fields' keyboard hints `datePickerKeyboardHint` and `datePickerTimeKeyboardHint`.
- **`FieldDatePicker` (WS-1995)**, in `./vee-validate`: `DatePicker` bound to a field, validating on each change as well as on blur (a date is written whole, and a calendar pick has no blur after it). `null` when empty, and a range with no date in it is `null` too; a partial range is a value for a rule of your own to refuse. It listens to `DatePicker`'s `update:valid` and `invalidReason` to refuse the field with the new `datePickerInvalid` ("Enter a valid date") or `datePickerOutOfRange` ("This date is not allowed") message, in English and Icelandic, and clears unreadable text on `resetForm`. `useFieldControl` takes `onReset` and returns `revalidate`.
- **`AddressFields` (WS-1933).** A delivery address in four fields, country, street, postcode and town, with the hosted checkout's autofill: given `lookup` (`createAddressLookup` from `@eldrajs/sdk`), the street offers the register's addresses on `Autocomplete` with the register's credit under the list, a picked or fully typed address fills in its postcode, and a whole postcode fills in its town, never over what was typed by hand. Each control keeps the browser's `autocomplete` token. `v-model:country`, `v-model:street`, `v-model:postcode`, `v-model:city`; `countries`, `names`, `ids`, `errors`, `required`, `disabled`; the default slot goes after the street. Labels are the new `addressCountry`, `addressStreet`, `addressPostcode`, `addressCity` and `addressSource` messages, in English and Icelandic. `useAddressAutofill` is the composable it is drawn from, for a form with fields of its own, and `suggestionPlace` writes a suggestion's second line.
- **A live price keeps one markup on and off sale (WS-1943).** With a `liveId`, `Price` always renders its sale parts (both hidden labels and the struck-through compare-at), each with `data-eldra-sale` and `data-eldra-on-sale`, and hides them by that attribute (`data-[eldra-on-sale=false]:hidden`); the current amount takes the sale colour from it too. A site router serving the page in another currency, where the record's sale is another, rewrites the attribute. The compare-at is marked even without one (its baked amount the price's). Without a `liveId` nothing changes.
- **A live product card keeps one markup in every currency (WS-1943).** With a `liveId`, `ProductCard`'s sale badge is always rendered for a `sale` or `new` decision, marked `data-eldra-sale`/`data-eldra-on-sale` and hidden off a sale, its "−20%" on the badge's label alone with `data-eldra-percent-off` (a custom `saleBadgeLabel` gets the sale marker only); a `new` badge hides on a sale. With a `liveId` and two or more `currencies` (new prop, every currency the store sells in; `shopperCurrency` names the page's), the price and the "Not available in …" line, quick add and its disabled stand-in, are all rendered, marked `data-eldra-sold` and the one that does not apply `hidden`, the line holding its text per currency (`data-eldra-by-currency`). A sold-out product keeps one "Sold out" button. `Badge` gets `labelAttrs`, bound on the element holding exactly its label.
- **A menu card's price for a site router (WS-1961).** `NavMenuCard` gets `liveId`, the product's id: the card's price is marked as the product's `minPrice` (`data-eldra-live`, with the amount and its currency, written as `formatMinorAmount` writes it) and as sold in the page's currency (`data-eldra-sold`), so a router serving the page in another currency writes it in that currency, or hides it where the product is not sold there. `notSold` keeps the price in the markup, `hidden`. Without a `liveId` nothing changes.
- `CurrencyPicker` marks its closed value with its text in every currency (`data-eldra-by-currency`), and a `value` slot gets `codeAttrs` and `labelAttrs` to bind on the element holding the code or the label, so a site router can write the picker in the visitor's currency (WS-1943).

### Fixed

- `CurrencyPicker` names the selling currencies in Icelandic from its own table (the names `@eldrajs/sdk/format` has), so the server and every browser print the same names. The server named them in Icelandic and Chromium, which has no Icelandic data, in English, so every page with a picker logged a hydration mismatch (WS-1720).
- `Dialog`, `Drawer` and every other modal on `useDialog`: the page no longer stays unscrollable after a dialog closes and unmounts in the same moment (closed by its button, Escape, the backdrop or a swipe while the parent removes it, or a link inside it that leaves the page). The browser sends the dialog's `close` event a task later, after the unmount had already removed its listener, so the dialog never left the open list and every later modal left the page locked.
- A `loading` `Button` no longer acts on a press: it keeps its focus and accessible name, adds `aria-disabled="true"` beside `aria-busy`, and emits no `click`. A submit button in that state no longer posts its form a second time. `LoadMore` does the same while `pending`: no second `load`.
- `RadioGroup` cards draw the keyboard focus ring around the card, the shape a keyboard user moves between, instead of around the small radio inside it. Plain layouts keep the ring on the radio.
- `FilterPanel` option rows reach the same 0.5rem past the text on both sides. A checkbox row was held to the column's width (`w-full`, and `Checkbox`'s `max-w-full`), so its negative side margins only shifted it left: flush on one side of a popover, 1rem short on the other. A colour row uses the same gutter now (it was 0.375rem), so colour and checkbox rows in one panel are the same width.
- The Icelandic `FilterPanel` search field no longer puts the facet's label after "í" ("Leita í Collection"): "í" takes the dative, which no code can derive from a label. The placeholder is "Leita að gildi", and the field's name "Leita að gildi í síunni {facet}".
- `useOverlay` (and so `Popover`, `Select`, `MultiSelect`, `SearchBar`, `Autocomplete` and `NavMenu`'s panels): pressing something inside an open popup that cannot take focus, such as a checkbox row's label text, no longer closes it. When the trigger still had focus, that press dropped focus to `<body>`, which read as focus leaving the popup, so a filter opened from its chip could only be ticked on its box.
- `useOverlay` (and the popups on it): a control inside an open popup that removes itself when clicked, such as an "Edit" button that swaps itself for a form, no longer closes the popup. Removing the focused control drops focus to `<body>`, and the press that would have kept the popup open had already been forgotten when the click began (WS-1734).
- `Accordion`: opening an item no longer shows its panel fully open for a frame before it animates. The click opens the `<details>` and starts the height animation in the same task, instead of waiting for the browser's later `toggle`, which a busy page could paint before.
- `Select` and `MultiSelect`: the chevron's icon fills its `chevron` part instead of keeping a fixed 18px, so `classes.chevron` resizes it and an open picker's chevron turns about its own centre (it used to overflow a smaller part and shift as it rotated).

### Added

- **Toast button actions close their toast, and toasts with an action stay longer (WS-1753).** Clicking a button action (`action: { label, onActivate }`) runs `onActivate` and closes the toast; `Toaster` emits `dismiss(id, 'action')` (new `ToastDismissReason`), and with an external `toasts` list it only emits, as for the other reasons. `closeOnActivate: false` keeps it open, the previous behaviour, for a "Try again" the app closes itself. `onActivate` may return a promise (not awaited). `useToast().show()` gives a toast with any action (button or link) at least 10s by default instead of success/info's 6s, so a person has time to reach and press it; an explicit `duration` still wins, and danger stays until closed. Toasts without an action are unchanged. New types `ToastButtonAction`, `ToastLinkAction` (the two halves of `ToastAction`) and `ToastDismissReason`.
- `NavMenu`'s card takes an optional `currency` (`NavMenuCard.currency`): its `price` is written in that currency rather than the ambient store currency, for a page shown in another one (WS-1719).
- **Live value markers (WS-1525).** `Price`, `StockBadge` and `ProductCard` mark their values for a serve-time rewrite (`@eldrajs/sdk/live`) when given the record: `Price`'s `liveId`/`liveKind`/`liveField` mark `currentValue` and `compareAtValue` with the amount in minor units, its currency and locale; `StockBadge`'s `liveId`/`liveKind` mark the root with the level; `ProductCardProduct.liveId` marks the card's availability and passes the id to its price and stock line. Without them nothing is marked. `Price` now formats through `@eldrajs/sdk/format`'s `formatMinorAmount`, which prints the same text it did.
- **`NavMenuLink.current` takes `'true'` (WS-1468).** `current: 'true'` (or `'page'`, same as `true`) sets `aria-current="true"` on an entry that holds the current page without being it, such as a category's ancestor; a top-level trigger with a panel carries `aria-current` too. `containsCurrent` reads every value; new helper `currentMark` in `navLinks`.
- **`NavMenu` link descriptions are a description, not part of the name (WS-1464).** A linked panel entry with a `description` is named by its label (and the hidden new-tab text) through `aria-labelledby` and described by the description through `aria-describedby`; an entry without one carries neither and draws no empty element. The drawer shows the descriptions too.
- **`ProductCard` theme wording and order (WS-1277).** New props `vendorPlacement` (`'above'`, the default, or `'below'`: the vendor line after the price), `maxSwatches` (dots before "+N", default `3`), `saleBadgeLabel` (text in place of the "−20%" percentage), `quickAddLabel`, `quickAddName` (the visible text and the full accessible name of quick add, defaulting to the messages as before) and `quickAddIcon` (a leading icon). New parts `saleBadge`, `newBadge`, `soldOutBadge` (each badge's root) and `quickAddLabel` (the button's label, to hide the word on narrow cards while the name stays). Defaults unchanged.
- **`NavMenu` `drawerMode: 'inline'` (WS-1277).** The narrow-screen menu opens as a disclosure under the bar instead of the modal side sheet (`sheet`, still the default): it hangs from the menu's positioning box as a mega panel does (make the root `static` to hang it from a whole header), fills the window below its top edge and scrolls on its own, with the entries and then the `drawerFooter` slot, which sits at the bottom of the window while the entries are shorter than it (the drawer is `100dvh` tall, so the foot rises with a phone's browser toolbars) and pads its bottom by the device's safe area. It opens the same way as the bar's panels (`duration-base`) and closes back up (`duration-fast`). Its button toggles it, keeps `aria-expanded`/`aria-controls` without `aria-haspopup`, and while open is named by the `close` message and draws an × (the `toggle` slot already gets `open`). No focus trap: `Escape` closes it and puts focus back on the button, and a press outside or focus leaving it closes it, so focus never walks into the page it covers. The `drawer`, `drawerBody` and `drawerFooter` parts style it; `drawerHeader` is the sheet's only. New type `NavMenuDrawerMode`.
- **`NavMenuLink.tone` (WS-1277).** `'accent'` draws a top-level entry in the accent colour in every state, in the bar and as a drawer row (a "Sale" link), and the entry carries `data-tone`. New type `NavMenuTone`.
- **`NavMenu` panels carry `data-layout`** (`dropdown` or `mega`) on the `panel` and `content` parts, so a theme can style a dropdown apart from a mega panel. `NavMenuSection` is now exported.
- **`CurrencyPicker` slots `leading`, `value`, `optionContent` and `label`, and part `label` (WS-1277).** `leading`, `value` and `optionContent` are `Select`'s own, passed through, so a header can draw the closed picker as "Prices in ISK" with an icon and each row as the currency's name with its code apart: `value` gets `{ code, label }` and still defaults to the code, `optionContent` gets `{ code, currencyName, label, selected }`. With `showLabel`, the `label` slot replaces the label's content (an icon beside the words) and the `label` part styles it.
- **`parseAmount`, `readAmount` and `createAmountEditor`** (`src/utils/amount.ts`): the one amount parser and the format-while-typing editor behind `UnitInput` and `CurrencyInput`, for a consumer reading a typed or pasted amount the same way. Types `AmountReading`, `AmountText`, `AmountEdit`, `AmountEditor`, `AmountEditorOptions`, `AmountInvalidReason`.
- **`UnitInput` and `CurrencyInput` `fixedFraction`, `nullable` and `placeholder`**, the `update:valid` event, and `isValid` and `invalidReason` on the instance; `CurrencyInput` exposes the same three (WS-1390).
- **`FieldUnitInput` and `FieldCurrencyInput` fail on text they cannot read (WS-1390)**, before their `rules` run, so the form never submits the number the field held. New messages `amountNotANumber` ("Enter a number." / "Sláðu inn tölu.") and `amountNoDecimals` ("Enter a whole number." / "Sláðu inn heila tölu."). The check is a field rule, so a form-level `validationSchema` that replaces field rules does not see it.
- **`NavMenu` draws cards (WS-1362).** An entry with `display: 'card'` and a resolved `card` is drawn as a card: its picture cropped to the new `cardAspect` prop (`width:height`, default `4:3`), the title, and `card.price` written with `formatPrice` in the ambient `CURRENCY_KEY` and `LOCALE_KEY` (a plain number without a currency). A column holding cards lays them two to a row in the bar and in the drawer; a plain entry beside them takes a whole row, and the heading, cards and plain entries of that column start at one edge. The column and the columns row carry `data-cards` for a theme to size it. The picture has an empty `alt` since the title beside it names the link. New parts `card`, `cardImage`, `cardTitle`, `cardPrice` (and `drawer…`), new helpers `isCard` and `cardAspectRatio` in `navLinks`. The `panelItem` slot still replaces the card; an entry without a resolved `card` stays a link.
- **`NavMenuLink.card` and `display` (WS-1326).** A resolved card (`{ image, title, price? }`) rides on the entry and reaches the `panelItem` slot as `link.card`. New type `NavMenuCard`.
- **`NavMenu` sections (WS-1321).** `NavMenuItem.sections` (new type `NavMenuSection`: `heading`, `headingLink`, `links`, `seeAll`, `display`), which a resolved Studio link carries for a theme that declares `tree.sections`, draws one column per section in a `mega` panel: a heading that links when it has a page, the "see all" entry last (`data-see-all`, and `isSeeAll` in the `panelItem` slot props), a section with only a heading link headed by that link's label, a section with nothing to show left out. `children` and `groups` keep working for a link without sections. New helper `panelRuns` in `navLinks`.
- **`CurrencyPicker`**: the currency a visitor shops in, a `Select` of full names with the code ("Euro (EUR)", in the page's language through `Intl.DisplayNames`) showing the code when closed; nothing with fewer than two currencies; `busy` marks a change on its way while still taking a newer choice. New message `currencyPickerLabel` ("Currency" / "Gjaldmiðill").
- **`toMinorUnits(amount, currency, locale?)`**: a major-unit amount as the minor units `Price` reads, by the currency's own decimals.
- **`ProductCard` `product.notSoldIn`** (a currency code): the product has no price in the shopper's currency. The price gives way to a line saying so ("Not available in EUR" / "Ekki til sölu í EUR") the stock line is hidden, and quick add is a disabled button with the same words. New part `notSold`; new message `notSoldInCurrency`, also through `@eldrajs/ui/vue-i18n`.
- **`Tabs` `size="sm"` and `fill`.** `sm` is a tab bar for a tool panel: 2.25rem tall tabs with 13px text at weight 500 (also when selected, so a label never changes width), a 0.375rem gap between an icon and its label, no gap between tabs and a 2px indicator across the whole tab; the selected text and the indicator are `--eldra-tabs-accent` (default the primary colour), the unselected text `--eldra-tabs-muted` (default `muted`) and the hover background `--eldra-tabs-hover-bg`, set on the `Tabs` to colour one tab bar without re-theming the kit. `fill` makes the tabs share the list's width equally, and a label too long for its share truncates with an ellipsis. On a keyboard-focused `sm` tab the indicator lifts so the focus ring is not covered. The variables apply to the underline variant only; `sm` pills keep the `primary` fill. Both reach every `Tab` through the context, in the `items` and the slots API, and in both variants. `md` and no `fill` render as before. New type `TabsSize`; new utility `text-tab-sm`.
- **`--eldra-scrollbar-width`** on `<html>` while a `Dialog`, `Drawer`, `Lightbox` or `SearchModal` is open: the width of the scrollbar the scroll lock hid (`0px` when none). A `position: fixed` element that spans the window, such as a fixed site header, pads itself with it (`padding-right: var(--eldra-scrollbar-width, 0px)`) so it does not widen when a modal opens.
- **`Lightbox` `zoom`** (default `false`) enlarges the current image to its real size: over the image the cursor is a magnifier and a zoom button shows, a click or the button zooms in, the mouse or the arrow keys pan, and a click, the button or `Esc` zooms out. An image under 1.25× its shown size offers no zoom; phones keep pinch-zoom. New part `zoomButton`; new messages `lightboxZoomIn` ("Zoom in" / "Stækka mynd") and `lightboxZoomOut` ("Zoom out" / "Minnka mynd"), also through `@eldrajs/ui/vue-i18n`.
- **`Autocomplete`** — a free-text field with a list of suggestions under it: an `Input` (same box, sizes, states, clear button and `FieldWrapper` wiring) that is an ARIA combobox with list autocomplete. `suggestions` (`{ value, label, description?, disabled? }[]`) are supplied by the consumer for the text now in the field; `loading`, `minLength` (default `1`), `messages`, `classes`, and `Input`'s `size`, `id`, `name`, `placeholder`, `autocomplete`, `inputmode`, `leadingIcon`, `clearable`, `invalid`, `describedBy`, `required`, `readonly`, `disabled`. The value is always the text: choosing a row emits `update:modelValue` with its `label`, then `select` with the suggestion, and anything else may be typed and kept. Slots `option` (`{ suggestion, active }`) and `footer`, plus `Input`'s three. With no suggestions the panel is closed. New parts `busy`, `panel`, `listbox`, `option`, `optionLabel`, `optionDescription`, `footer`; new message `suggestions` ("Suggestions" / "Tillögur"), also through `@eldrajs/ui/vue-i18n`; new types `AutocompleteProps`, `AutocompleteSuggestion`, `AutocompletePart`, `AutocompleteOptionSlotProps`; `<EldraAutocomplete>` through the resolver.
- **`FieldAutocomplete`** in `@eldrajs/ui/vee-validate` — `Autocomplete` bound to a vee-validate field, with the typed-control validation defaults. New type `FieldAutocompleteProps`.
- **`MultiSelect` `selectAll`** adds a "Select all" button to the footer, before Clear. It adds every enabled option the list is showing to the selection, so with a search typed it selects the matches only, and it is disabled once they are all selected. New part `footerSelectAll` and message `selectAll` ("Select all" / "Velja allt"). On by default: an existing `MultiSelect` gains the button; `:select-all="false"` leaves it out.
- **`@eldrajs/ui/flag`** — `CountryFlag`, the flag `PhoneInput` draws, for use on its own: `<CountryFlag country="NO" />` beside a country's name in a select, an address or a language switch (decorative), or with `label` as a named image. No peer dependency. The artwork is the same lazy chunk `@eldrajs/ui/phone` loads, fetched when the first flag mounts; `preloadCountryFlags()` fetches it sooner. `<EldraCountryFlag>` resolves from this entry (`flagComponentNames` in `@eldrajs/ui/resolver`). `preloadPhoneFlags` stays in `@eldrajs/ui/phone`, as the same function.
- **`@eldrajs/ui/phone`** — `PhoneInput`, a phone number field with its country inside it: a country button (flag, dialling code) that opens a searchable country list under the field (`preferredCountries` first, then A to Z; found by name, dialling code or ISO code), and a number spaced the way the country writes it as it is typed, with the caret kept in place. `modelValue` is the number in E.164; `v-model:country`, `defaultCountry`, `countries`, `locale`, `size`, `name` (posts the E.164 value), `placeholder` (an example number by default), a `flag` slot and a `change` event (`{ e164, country, callingCode, nationalNumber, valid }`). Typing or pasting a number that starts with `+` picks the country. Also exported: `isValidPhone`, `parsePhone`, `phoneRule`, `phoneCountries`, `phoneCallingCode`, `phoneCountryName`, `phoneExample`, `preloadPhoneFlags`. `libphonenumber-js ^1.13` is a new optional peer, imported by this entry only; the flags (country-flag-icons, MIT) are one lazy chunk. `<EldraPhoneInput>` through the resolver, from `@eldrajs/ui/phone` (`phoneComponentNames`).
- **`@eldrajs/ui/phone/vee-validate`** — `FieldPhoneInput`, `PhoneInput` bound to a vee-validate field with the typed-control validation defaults; with no `rules` it checks the number against the country the field is on. `phoneRule({ country, locale, messages })` returns `true` or a message naming the country.
- **Messages** `phoneCountry`, `phoneCountryList`, `phoneSearch`, `phoneSuggested`, `phoneAllCountries`, `phoneNoMatch`, `phoneInvalid` and `phoneInvalidNumber`, in English and Icelandic and through `@eldrajs/ui/vue-i18n`.
- **`eldra-focus-has-open`** in `utilities.css`: turns an element's `eldra-focus` ring on while a descendant has `aria-expanded="true"`, for a box whose popup opens from a button inside it.
- **`validateOnMount`, `validateOnBlur` and `validateOnValueUpdate` on every `Field*`**, deciding per field when it validates: on mount (default `false`; the message is shown at once), on blur (default `true`), and on every value change once touched or submitted (default `false` for a typed control, `true` for a choice control). A submit always validates every field. They hold with `rules` on the field and with a `validationSchema` on the `Form` alike. `FIELD_VALIDATION_DEFAULTS`, `FIELD_CHOICE_VALIDATION_DEFAULTS` and `FIELD_VALIDATION_PROPS` are exported from `@eldrajs/ui/vee-validate`, and `FIELD_ONLY` now includes the three names.
- **`Notice`** — an inline message that stays in the page flow: `tone` (`info`, `success`, `warning`, `danger`; `data-tone` on the root), `title`, `text` / default slot, a default icon per tone (`icon` replaces it, `null` removes it), `headingLevel`, an `actions` slot and `classes`. `role="status"` for `info`, `success` and `warning`, `role="alert"` for `danger`; `announce: false` drops the role. New types `NoticeProps`, `NoticePart`, `NoticeTone`; `<EldraNotice>` through the resolver.
- **`StepIndicator`** — a non-interactive ordered list of steps: `steps` (`{ label, description? }`), `current` (index from 0), `orientation` (`horizontal`, `vertical`) and `classes`. `aria-current="step"` on the current step, "(completed)" / "(not started)" in visually hidden text on the others. New messages `stepCompleted`, `stepNotStarted`; new types `StepIndicatorProps`, `StepIndicatorStep`, `StepIndicatorOrientation`, `StepIndicatorState`, `StepIndicatorPart`; `<EldraStepIndicator>` through the resolver.
- **`RadioGroup` cards take a leading icon or logo**: `icon` on an option (a decorative 1.25rem icon between the radio and the title) and a `leading` slot (`{ option }`, for a logo or any other content; it wins over `icon`), centred against the title and the hint together. Cards only. New part `leading`. A card with neither renders as before.
- **`Spinner`** is exported: the circle `Button` and `LoadMore` draw, for a wait outside them. Decorative unless `label` names it (`role="img"`); 1.125rem unless a size class on it says otherwise. New type `SpinnerProps`; `<EldraSpinner>` through the resolver.
- **`Skeleton`'s `box` variant and `height` prop**: one plain shimmering shape that is the component itself, sized by `width` / `height` or by classes on it (`<Skeleton variant="box" width="12rem" height="3rem" />`, `<Skeleton variant="box" class="h-24 rounded-full" />`). Unsized, it is full width and `--eldra-skeleton-box-height` tall (default `1rem`).
- **`Skeleton` CSS variables**: `--eldra-skeleton-line-height`, `--eldra-skeleton-line-gap` and `--eldra-skeleton-title-height` size the `text` and `title` rows (defaults `0.875rem`, `0.3rem`, `1.5rem`, as before); `--eldra-skeleton-color`, `--eldra-skeleton-highlight` and `--eldra-skeleton-duration` set the fill, the glare and the shimmer's cycle. They apply to `Price`'s loading state too.
- **`--eldra-button-border-width`** (default `1px`) sets the border width of every `Button` variant except `link`, at the same height; an attached `ButtonGroup` overlaps its buttons by the same width, so they still share one line.
- **`@eldrajs/ui/vue-i18n`** — the kit's messages read through an app's vue-i18n (`useEldraUiI18n()`, or `eldraUiI18nMessages(i18n.global)` for `MESSAGES_KEY`), so the kit is translated with the rest of the app and follows a locale switch. Keys live under `eldraUi.*`; `toVueI18nMessages(enUS | isIS | yours)` produces them (named values, plural forms, a suffixed key per non-count branch such as `pageN_current`); `icelandicPluralRule` for vue-i18n's `pluralRules`. A missing key falls back to English. `vue-i18n ^11` is a new optional peer, imported by this entry only.
- **`topLayerDialog(anchor)`** is exported: the open modal `<dialog>` a popup anchored to `anchor` must be teleported into (`body` would paint it behind the top layer), or `null`. The same answer `Select`, `Popover` and `Tooltip` use, for a consumer's own teleported popup.
- **`MultiSelect` `tagPlacement: 'inside'`** draws the removable tags in the field, which wraps and grows, with `maxTagRows` (default 2) collapsing the rest into a "+N" tag; new `field` and `tagMore` parts. The default stays `'below'`.
- **`Button` as a static tag, and `keepNameWhileLoading`.** A string `as` other than `'button'`/`'a'` with no `href` renders that tag (`<span>`, `<div>`) with the button look and nothing interactive — no `type`, `disabled`, `tabindex`, `aria-pressed`, `aria-disabled` or `aria-label` — for a button-looking part inside a control that is itself the button; `'button'`, `'a'` and a component `as` without `href` still render a `<button>`. `keepNameWhileLoading` (default `false`) keeps the label hidden by the overlay spinner in the accessibility tree (`opacity-0` instead of `invisible`), so slot content keeps naming a loading button that has no `label`; a `label` still wins.
- **`Switch`'s `invalid`**: `aria-invalid="true"` on the switch without an error row, for a caller that shows its own message, like `RadioGroup`'s `invalid`.
- **`data-variant` on every `Toast` root** (`success`, `warning`, `danger`, `info`), also on the toasts a `Toaster` renders, for a consumer's per-variant colours through an attribute selector.
- **`@eldrajs/ui/scoped.css` and `provideEldraScope(name = 'default')`**, for embedding the components in another Tailwind app or beside this package's own components on a page. `scoped.css` is `components.css` with every theme variable renamed into `--eldra-tw-*` and every keyframes into `eldra-*`, the token defaults on the outermost `[data-eldra-scope]` instead of `:root`, every rule inside `@scope ([data-eldra-scope]) to ([data-eldra-slot] > *)`, unlayered. Below `provideEldraScope`, every component renders `data-eldra-scope` on its root, its teleported parts and its own elements beside slot content; every element holding slot content carries `data-eldra-slot` (whenever the slot has content, provider or not), where the scoped styles stop. New export `ELDRA_SCOPE_KEY`.
- **Wrapper hooks on `Input` and `Textarea`.** Both expose `control` (the native element) and `focus()`. While the field is not invalid, an `aria-invalid` the caller passes (`"false"`) is kept. `Input`'s `inputmode` takes `false`, so a `number` field can render no `inputmode` at all.
- **`RadioGroup`'s `invalid`**: the error state and `aria-invalid="true"` on every radio without an error row, for a caller that shows its own message. Options take `optionAttrs` (the `<label>`) and `inputAttrs` (the native radio) for ids, classes and `data-*` hooks. New parts `input` and `dot`.
- **`Toast`'s `info` variant** (polite, timed like `success`, its icon in the text colour) and **`closable`** (default `true`; `false` renders no close button and ignores `Escape`), also on `useToast`'s `show()`.
- **`Pagination`'s wrapper options**: `fixedLength` (the row keeps the same number of items on every page, the window sliding against the ends), `disabled` (every control inert, the current page still marked), `responsive` (default `true`; `false` keeps the numbered form at every width), `showSinglePage` (renders with one page) and a per-instance `messages` prop.
- **`FieldWrapper` without a visible label, and `labelSuffix`.** `label` is optional: left out, no `<label>`/`<legend>` renders and the context's new `labelled` is `false` (`labelId` is still set), so name the control with `aria-label`; a `Checkbox` or `Switch` inside keeps its own label. The `labelSuffix` slot follows the required or optional mark inside the label. `counter.max` is optional: without one the counter shows the length alone.
- **`Toaster` renders an external queue**: `toasts` (`ToasterToast[]`; given, the `useToast` store is untouched and closing or a `duration` running out only emits `dismiss(id, reason)`), `position` (`top-left` … `bottom-right`, default `bottom-right`), `maxVisible` (the newest kept), `newestOnTop` (default `false`) and `teleportTo` (default `body`; an open `Dialog` still wins). New types `ToasterToast`, `ToasterPosition`.
- **Field chrome on standalone controls.** `Checkbox` and `Switch` take `requiredMark` (`FieldWrapper`'s `*`, plus a visually hidden "Required" when no native `required` announces it) and `error` (`FieldWrapper`'s error row, first in `aria-describedby`, and `aria-invalid="true"`); a `Checkbox` with an `error` wraps its row and the message in the new `field` part. `RadioGroup` takes `help` (`FieldWrapper`'s help row, described after the error). New parts `requiredMark`, `error`, `errorIcon` (and `Checkbox`'s `field`, `RadioGroup`'s `help`).
- **`Button`'s `to`, `spinnerPlacement` and rich slot content.** `to` hands a router destination (a path or route object) to a component `as` with no `href`; disabled, it stays the component, inert, its click cancelled before the router's handler. `spinnerPlacement: 'start'` (default `'overlay'`) draws the spinner before a visible label. A default slot holding elements (an icon and text) lays out in the button's own gap. New type `ButtonSpinnerPlacement`.
- **`Dialog`'s `title` slot** (your own heading markup in place of the `<h2>`, still the accessible name; `title` is now optional, so name a dialog with neither through `aria-label`), **`closeButton`** (default `true`) and **`closeOnEscape`** (default `true`; also a `useDialog` option, which also cancels the `Escape` keydown).
- **`Select` / `MultiSelect` wrapper hooks.** `keywords` on `SelectOption` (search matches them, never drawn); `loading` (a spinner status row in place of the list, the listbox `aria-busy`); `creatable` with the `create` event (a last "Create “query”" option, hidden when a label already equals the query); `renderBatch` (renders long lists in batches, search still covers every option); slots `optionContent` (a row's content, keeping its checkbox or check), `leading` (the trigger's leading mark, from the chosen option or options) and `loading`; the `tag` slot gains `remove`. New parts `loading`, `createOption`; new message `createOption`.
- **`Popover` options**: `offset`, `viewportPadding`, `reference`, `disabled`, `haspopup`, `labelledByTrigger`, `openOnArrowDown`, `focusOnOpen`, `closeOnOutsideClick`, `closeOnFocusOutside`, `closeOnEscape`, `returnFocus`, `closeWhenTriggerHidden` and `exclusive`; `placement` is followed while open and takes the `left`/`right` placements; the default slot gets `open`/`toggle`; exposes `open`/`close`/`toggle`/`update`.
- **`Tab`'s `disabled`** (also `TabsItem.disabled`): not selectable, skipped by the arrow keys and `Home`/`End`, `aria-disabled="true"`, never the default selection. `TabsEntry` gains an optional `disabled()`; an entry registered without it reads as enabled.
- **`Switch`'s `thumb`, `trackStart` and `trackEnd` slots** (`{ checked, disabled }`), decorative content drawn in the thumb and at its two resting places on the track. New parts `trackStart` and `trackEnd`, new type `SwitchSlotProps`.
- **`RadioGroup`'s optional `legend` and `requiredMark`.** Without `legend` no `<legend>` renders; name the fieldset with `aria-label`/`aria-labelledby`. `requiredMark` shows `FieldWrapper`'s `*` (plus a visually hidden "Required") without native `required`. New part `requiredMark`.
- **`Radio`** — one native radio in the `RadioGroup` plain-row design, for radios whose siblings are rendered apart: v-model of the group's value plus `value`, `name`, `label`/default slot, `hint`/slot, `size`, `disabled`, `invalid`, `classes`; attributes reach the input. New types `RadioProps`, `RadioPart`, `RadioValue`; `<EldraRadio>` through the resolver.
- **`Dialog`'s colour variables**: `--eldra-dialog-background`, `--eldra-dialog-border`, `--eldra-dialog-text`, `--eldra-dialog-muted` and `--eldra-dialog-backdrop`, read by the dialog's own chrome only and falling back to the theme colours, so a dialog can be recoloured without re-theming its slotted content.
- **`Input`'s `prefix` slot** (and part): interactive leading content such as a calendar button. A prefix or suffix row wider than one action now pushes the text clear of it.
- **`Textarea`'s `clearable`** with a `clear` event, `prefix`/`suffix` slots, and `prefix`/`clearButton`/`suffix` parts.
- **`MultiSelect`'s `tagItem` slot** (`{ option, remove, removable, removeLabel }`) replaces a whole tag, remove button included. Render the remove control only while `removable`, as a `<button type="button">` named `removeLabel`; `remove` deselects and returns focus to the trigger.
- **Chrome colour variables on `Popover`, the select panels and `MultiSelect` tags**, read by their own parts only, so a consumer recolours them without redefining theme variables over slotted content; each falls back to the token its part drew before. `Popover`: `--eldra-popover-background`, `-border`, `-text`. `Select`, `MultiSelect` and `SearchBar` panels: `--eldra-select-panel-background`, `-border`, `-text`, `-muted`, `-active`, `-check`, `-check-contrast`, `-check-border`. `MultiSelect` tags: `--eldra-select-tag-background`, `-text`, `-muted`.
- **`NavMenu`'s `groups`**: a column heading with a page of its own, `[{ label, href?, newTab?, current? }]` matched to the children's `group` by label, is a link in the bar and in the drawer (the new `groupLink` part) with no `groupHeading` slot. New type `NavMenuGroup`.
- **Phone menu variables.** `--eldra-nav-menu-drawer-row-height` (default `3.5rem`), every top-level row in `NavMenu`'s drawer; `--eldra-nav-menu-drawer-indent` (default `var(--eldra-space-4)`), how far a panel's links sit in from their row. `Drawer` takes `--eldra-drawer-header-height` (default `4rem`), `--eldra-drawer-header-padding` (default `var(--eldra-space-4)`; `0px` gives the row exactly the header height) and `--eldra-drawer-gutter` (default `1.5rem`), and adds the device's safe areas around its header, body and footer, so a full-screen drawer clears a notch and the home indicator under `viewport-fit=cover`.

- **`TablerIcon`** — any Tabler icon by the name a `tabler-icon` CMS field holds: Tabler's kebab-case name (`cash-register`), which Studio and the MCP store, or the older export name (`IconCashRegister`) that content saved before 17 Oct 2026 may hold, stega tolerated. `Icon`'s `size`, `label` and `classes`, plus `strokeWidth`; filled icons are filled. The icon is in the server HTML and hydration loads nothing; a page rendered in the browser loads only the data file holding each icon it draws (512 lazy chunks, every `@tabler/icons-vue` 3.48.0 export). An unknown name draws an empty box and warns once, never throws. New exports `tablerIconName` and `preloadTablerIcons`, types `TablerIconProps` and `TablerIconPart`; `<EldraTablerIcon>` through the resolver.
- **`SiteForm`** draws any form built in Studio from its definition (`definition`, or `formKey` read in the browser) and submits it through the SDK's `client.forms`: every field type with its own control, labels for `locale`, the platform's own checks and wording before sending, the honeypot, Cloudflare Turnstile when the form has a site key (and nothing third-party when it has none), a `422`'s messages under their fields and in an error summary, `429`, `413` and network failures in the summary, the success panel or the merchant's redirect (`navigate`), and the "check your inbox" state of a subscribing form. `layout`, `heading`, `submitLabel`, `classes` (`SiteFormPart`), slots `submit`, `success`, `loading`, `failed`, events `success` and `error`. **`useSiteForm`** is the state it is drawn from, for markup of your own. New messages `formSubmit`, `formSubmitting`, `formLoading`, `formLoadFailed`, `formRequired`, `formRequiredCheckbox`, `formInvalidEmail`, `formInvalidNumber`, `formInvalidUrl`, `formInvalidOption`, `formInvalidFormat`, `formTooShort`, `formTooLong`, `formRefused`, `formRateLimited`, `formTooLarge`, `formUnavailable`, `formSpamCheckRequired`, `formSpamCheckFailed`, `formSuccessTitle`, `formPendingTitle`, `formPendingMessage`, in English and Icelandic. New types `SiteFormClient`, `SiteFormDefinition`, `SiteFormField`, `SiteFormValue`, `SiteFormStatus`, `SiteFormSuccess`, `SiteFormFailure`, `SiteFormFailureReason`, `SiteFormSubmitOutcome`, `SiteFormLayout`, `SiteFormPart`, `SiteFormProps`, `UseSiteFormOptions`, `UseSiteFormReturn`.
- **`Image` exact crops.** `zoomOrigin: 'focal'` zooms around the focal point itself, so a crop can reach the edges of the picture; the default, `'band'`, keeps the origin in the band the page builder's framing clamps to, so stored framings render as before and as Studio previews them. `crops: ImageCrop[]` art-directs the one `<img>`: a `ratio`, `focal`, `zoom` and `sizes` per media condition, first match first, with `sizes` scoped and scaled per crop, so a phone gets its own crop without a second download. `ratio` also takes a number (width ÷ height). New type `ImageCrop`.
- **`NavMenu`** — the header navigation: top-level links, and buttons opening a `dropdown` panel or a `mega` panel of columns (entries with `description`, `badge`, `current`, `newTab`). Disclosure pattern: `Enter`/`Space` open, `Tab` walks through, `Escape` closes and returns focus, an outside click or focus leaving closes, one panel at a time; plus the APG arrow keys (`←`/`→`/`Home`/`End` along the bar, `↓`/`↑` into and through a panel, never wrapping). Optional `openOnHover`, opening after a 150ms rest and closing 150ms after the pointer leaves; a closing panel fades out. Below `collapseBelow` (default `lg`; also `md`, `xl`, the container breakpoints `@tablet`/`@content`/`@wide`, `never` and `always`) it becomes a menu button and a left `Drawer` with accordion rows. Takes a resolved Studio link tree as it is. `variant`: `ghost` (default; text colour with a fill on hover and while open) or `muted` (muted text turning the text colour on hover, while open and on the current page, no fill), for the bar and its panels alike. `linkAs`, `classes`, slots `panelItem`/`groupHeading`/`panelFooter`/`toggle`/`drawerFooter`, `v-model` (open panel) and `v-model:drawerOpen`, exposed `close()`. New messages `navMenuLabel`, `navMenuOpen`, `navMenuDrawer`, `navMenuOverview`; new CSS variables `--eldra-nav-menu-offset`, `--eldra-nav-menu-dropdown-min`/`-max`, `--eldra-nav-menu-column-min`.
- **`NavMenu`'s phone menu**: `drawerLayout` (`accordion`, the default, or `sections`, each panel listed open under its label, the new `drawerSectionHeading` part naming its list, group headings kept where a panel has them); `drawerItems`, the drawer's own entries when they differ from the bar's (a mega panel's area pages, a bar panel's footer links as rows); the `drawerHeader` slot (`{ close }`) for a logo and a call to action in the drawer's header row; the `triggerIcon` slot (`{ item, open }`) replacing the panel buttons' chevron, still turned over while open; `placement` (`bar` or `drawer`) in the `panelItem` and `groupHeading` slot props; new parts `drawerRoot`, `drawerHeader`, `drawerClose`, `drawerBody`, `drawerSectionHeading`. New types `NavMenuDrawerLayout`, `NavMenuPlacement`, `NavMenuPanelPart`, `NavMenuDrawerPanelPart`, `NavMenuPanelItemSlotProps`, `NavMenuGroupHeadingSlotProps`.
- **`Drawer`'s `header` slot**: content for the header row, after the title and before the close button.
- **`Drawer` swipes closed** (`swipe`, default `true`): a side drawer follows a drag toward its edge after `--eldra-drawer-swipe-threshold` (default `24px`), by the header with a mouse or pen and from anywhere with a finger, and closes past 35% or on a flick, else springs back; the backdrop fades with the drag. `close` fires with the new reason `"swipe"`.
- **`Drawer`'s `mobileSheet`** (default `false`): below a 48rem viewport, a bottom sheet of its content's height (up to `--eldra-drawer-sheet-gap`, default `3rem`, from the top) with rounded top corners (`--eldra-drawer-sheet-radius`) and a grab handle (new `handle` part, `--eldra-drawer-handle-color`), dragged down by the handle, the header, or the body once it is scrolled to the top.
- **`@eldrajs/ui/components.css`** — `style.css` without Tailwind's preflight, whose reset reached every element on the page (rich-text headings, lists, links and paragraphs lost their browser defaults). Same theme and utilities; the reset only touches elements inside a component: every component's outermost element, and every panel, bubble or toast region it teleports, now carries the public `data-eldra-ui` marker, and the reset reaches those and the `data-part` elements within them, so a site's own `data-part` elements (Ark UI and Zag included) keep their defaults. `Rating`'s stars, `FilterPanel`'s colour ring, `SearchBar`'s no-results text and `SearchModal`'s key hints no longer lean on the global reset, so they draw the same under either stylesheet.
- **`zoomSizes(sizes, zoom)`** — multiplies every length in an `<img sizes>` list by `zoom`, keeping its media conditions (`(min-width: 1024px) 50vw, 100vw` at zoom 3 is `(min-width: 1024px) calc(50vw * 3), calc(100vw * 3)`); a zoom of 1 or less, `auto` and a size-less condition are left as given. What `Image` now does to its own `sizes`, for a renderer that draws a zoomed crop itself.
- **`Breadcrumb`'s `structuredData` prop** (default `true`, so nothing changes by default). `false` omits the component's own `BreadcrumbList` JSON-LD `<script>`, for a page whose theme already writes one at page level (`@eldrajs/theme-core`'s `buildBreadcrumbLd`); two on one page is duplicate markup.
- **`RangeSlider`** — the design spec's new "Range slider" section: two thumbs on one track for a numeric span, `modelValue: [number, number]` that cannot cross, `min`/`max`/`step`/`largeStep`, an optional `inputs` row of typed min / "to" / max fields, `formatValue` for every number the control speaks or prints, `disabled`, `label` with `minLabel`/`maxLabel` for the two ends, per-part `classes` and the `messages` prop (five new keys: `minimum`, `maximum`, `minimumOf`, `maximumOf`, `to`). Each thumb is a `role="slider"` reporting **its own** limits — the minimum thumb's `aria-valuemax` is the maximum thumb's current value — with an `aria-valuetext` run through `formatValue`, so a price filter announces "$1,200" rather than "1200", and both ends are their own tab stop because both have to be reachable. `←`/`↓`/`→`/`↑` move by `step`, `Shift` with any of them and `PageUp`/`PageDown` by `largeStep`, `Home`/`End` to the focused thumb's own limits. A pointer press anywhere on the rail moves the **nearer** thumb and keeps dragging it, parking it against its neighbour rather than swapping; the rail is `target-touch` tall below its container's tablet width (`target-min` from it) and each thumb's hit area follows. A typed value commits on **blur or `Enter` only**, never on a keystroke, snapped and clamped to the bounds and to the other thumb, with an emptied field falling back to that end of the range. `update:modelValue` reports every move, `change` once the move is over (pointer release, key release, field commit, and a pointer capture lost without either) — the one anything that costs a request should listen to. The typed fields are the same box as `Input`, in the same states, drawn from the shared field recipes rather than a copy of them, and they ask for the decimal keypad when the step has fraction digits. A slider nobody binds `v-model` to **follows its bounds** until something moves it, so a price filter whose `facets.price` arrives after the first render spans the catalogue instead of collapsing at its cheapest product; a `max` below `min` is treated as an empty range at `min` (with a dev-only warning) rather than reporting a value outside its own thumb limits. Both bounds are stops of their own alongside the step grid, so a catalogue's off-grid highest price can still be chosen, and every result is rounded to the digits the step is written with (a `0.1` step twenty times is `2`, not `1.9999999999999998`).
- **`RangeSlider`'s `inputs` slot** — the typed min / "to" / max row is replaceable, and the value is not. A store filtering by price wants its *own* currency field (the symbol, the store's grouping, the caret behaviour a money field has), which the built-in generic number fields cannot be without this package deciding a consumer's money formatting for them. The slot is handed `{ value, min, max, step, disabled, labels, commit }`: `labels` is the two names the thumbs already carry plus the word between the fields (name a replacement field with the same string its thumb uses, or a screen reader hears two names for one end), and `commit(end, next)` — `end` being `0` or `1` — applies that end exactly as a built-in field's blur does: snapped to the step grid, clamped to `[min, max]`, clamped against the other thumb, then `change` emitted once. It returns the number actually applied, which is what a controlled field should show (the parent has not written back yet, and an `Enter` commit leaves the field focused), and `null` is an emptied field, falling back to that end of the range. Call it on **blur or `Enter`**, never per keystroke — a commit per character would snap and clamp a half-typed number. The built-in fields are the slot's default content, so nothing changes for a consumer that does not fill it, and the `inputs` prop still decides whether the row exists at all. New exported types: `RangeSliderInputsSlotProps`, `RangeSliderEnd`.
- **`FilterPanel`** — the design spec's new "Filter panel" section: the faceted product filter a collection or search page is narrowed with, as one core component. `facets: FilterFacet[]` are five ways of drawing the same values — `list` (checkbox rows with counts), `colour` (real product swatches as rows or tiles), `size` (equal tiles grouped under one sub-heading per size system, with a **Size guide** link), `range` (a two-thumb `RangeSlider` with Min/Max fields and an optional decorative histogram) and `toggle` (one `Switch` per yes/no facet, never a checkbox pair) — and `modelValue` is the selection keyed by facet id (two-way), an array of values per facet or the two ends of a range. `mode` is `sidebar` or `drawer`, `showHead` draws the title and **Clear all**, `showApplied` the removable chips, and `title`/`label`/`locale`/`currency`/`resultCount`/`dense`/`idPrefix`/`classes`/`messages` the rest. Events: `update:modelValue` and `change` after every check, switch, committed range or field; `apply` when the drawer's **Show N products** is pressed; `clear` after **Clear all** has reset every facet, ranges included; `remove` with `{facetId, value}` for a chip. Slots: `foot` (the drawer foot, whose default content is the spec's own two buttons) and `facet` (one facet's body, for a type this package does not draw). `defineExpose({ focusTitle, focusChip })`.
  Each group is a disclosure the spec describes exactly and `Accordion` cannot be: an `h3` holding a `<button type="button" aria-expanded aria-controls>` with a selected-count `Badge` named "N selected" and, while collapsed, a `muted` summary of the selected labels that is part of the trigger's own name; the body is a `<fieldset>` with a visually hidden `<legend>`, and `Esc` inside it collapses the group and returns focus to the trigger in sidebar mode (in the drawer the key carries on to the dialog). Every value is a real `<input type="checkbox">` however it is painted — a swatch and a size tile are one stretched invisibly over the whole row or tile, so the whole thing is the target and carries the one focus ring — named as a whole sentence ("Sweaters, 18 products", "Knitwear M, 14 products", plus ", none available" where nothing is left). A `list` facet shows the first 6 values then **Show all N** / **Show fewer**, and more than 12 values add a search field above it that filters the **whole** list, case- and accent-insensitively, with a persistent `role="status"` region saying "No matches for “x”". A value with 0 products stays in place, disabled and struck through — never hidden, so the list does not jump — and a value the shopper has selected is never disabled. A swatch's check mark picks its own ink from the colour's relative luminance, so it stays visible on a colour nobody chose, and selection is never colour alone (a ring, a check mark and a bold name). Colour rows go to two columns only once the **panel itself** is 26rem wide, which a 15rem sidebar never is. The panel is a `<form>` named "Product filters" that never submits, and it is deliberately **URL-free**: the query string, the debounce window and the result count stay with the owning page, because a published component that wrote a query string would hard-wire a router into every store that installed it.
  **A range facet with fewer than two distinct values is not drawn at all** — no group, no single thumb that cannot move, no pair of fields reading "3,500" to "3,500". A catalogue whose cheapest and dearest product cost the same has no span to narrow, and a control that answers every gesture with nothing says there is something to filter when there is not. A leftover selection for such a facet (one inherited from a URL, or from a catalogue whose span has since collapsed) is dropped on the **next change** rather than on mount, so the panel never emits a change nobody asked for, and it never counts towards **Clear all**. Every other facet type is drawn whatever it holds: an empty `list` says, truly, that the catalogue offers no values for it.
  Pure modules beside it, all exported from the root entry: `useFilterPanel.ts` (`toggleValue`, `removeValue`, `setRange`, `clearedSelection`, `rangeOf`, `rangeLimits`, `isRangeAtLimits`, `isRangeSelection`, `selectedValues`, `isValueSelected`, `isValueDisabled`, `facetSelectedCount`, `facetSummaryLabels`, `facetStartsOpen`, `hasSelection`, `appliedFilters`, `foldForSearch`, `matchesSearch`, `facetIsSearchable`, `facetCanShowAll`, `facetIsRenderable`, `renderableFacets`, `dropOmittedFacets`, `facetHasHiddenValues`, `visibleFacetValues`, `facetValues`, `facetRows`, `sizeSystemGroups`, `histogramBarInRange`, `FILTER_VALUES_SHOWN`, `FILTER_SEARCH_FROM`) and `swatchInk.ts` (`swatchInk`, `swatchLuminance`, `SWATCH_INK_LUMINANCE_THRESHOLD`). Two rules in there are worth knowing before writing an adapter for it: a facet's key is **removed** rather than emptied when its last value goes, and a range at its own limits is no key at all — one representation of "nothing selected here", which is what lets **Clear all** know whether it has anything to clear and makes a round trip through a query string idempotent. New types: `FilterFacet`, `FilterFacetValue`, `FilterFacetType`, `FilterFacetLayout`, `FilterFacetSelection`, `FilterSelection`, `FilterPanelMode`, `FilterPanelPart`, `FilterPanelProps`, `FilterRemoval`, `AppliedFilter`, `SwatchInk`, `FacetListState`, `FacetRow`, `SizeSystemGroup`. New messages, all under a `filterPanel*` prefix: `filterPanelTitle`, `filterPanelLabel`, `filterPanelClearAll`, `filterPanelApplied`, `filterPanelRemoveFilter`, `filterPanelShowAll`, `filterPanelShowFewer`, `filterPanelSearchLabel`, `filterPanelSearchPlaceholder`, `filterPanelValueName`, `filterPanelSizeName`, `filterPanelNoneAvailable`, `filterPanelImpliedBy`, `filterPanelUnder`, `filterPanelSizeGuide`, `filterPanelMin`, `filterPanelMax`, `filterPanelOrMore`, `filterPanelShowResults`, `filterPanelShowProducts`. New per-component CSS variables, documented in the README's Customisation table: `--eldra-filter-subheading-tracking`, `--eldra-filter-swatch-edge-width`, `--eldra-filter-swatch-ring-width`, `--eldra-filter-histogram-bar-min`, `--eldra-filter-histogram-bar-radius`.
- **`Chip` takes a `messages` prop.** It renders one string itself — `removeTag`, the remove button's name — and the override for it is often **per chip** rather than per app: a row of filter chips all read "Brown", "M", "Sweaters", and each remove button has to say which facet it belongs to ("Remove filter Colour: Brown"), which one provided string cannot do because it cannot see the chip. The ambient `provideEldraUiMessages` still applies underneath, as everywhere else.
- **`FilterFacet` range shape gains `slider?: boolean`** (default `true`), and `RangeSlider` gains the `trackVisible` prop it is drawn through. `false` draws the labelled Min and Max fields alone — no rail, no thumbs, no track, no histogram — for a catalogue whose prices sit in a few tight clusters a track cannot separate; the fields keep every clamping, snapping and commit rule the slider shape has, because `RangeSlider`'s `inputs` row and its `commit` function are unaffected by whether the rail is drawn. Both additive, and both default to the slider shape every existing consumer already has.
- **`RangeSlider`'s `formatValue` is told which end it is formatting**, and gains a `track` slot. Both additive: `formatValue?: (value: number, end?: RangeSliderEnd) => string` hands `0` (the minimum) or `1` (the maximum) to the formatter for a **thumb's** own text, so a formatter can say something true of one end alone — a price filter's maximum thumb sitting at `max` announcing "$240 or more", because above the catalogue's highest price there is nothing left to exclude, which the one-argument signature could not express. The typed fields deliberately get no `end`: a field holds a number the shopper edits, and "$240 or more" is not one. Every existing one-argument formatter is unaffected. The `track` slot draws a decoration over the track's own span — a price histogram is the one it exists for — rendered inside the gutter box and **before** the rail, so it is exactly as wide as the track without knowing what `eldra-range-gutter` currently reserves for a thumb and its ring, and so it never takes a pointer press away from the rail (a decoration is not a second way to set the value). It is handed `{ value, min, max, step, disabled, percent }`, `percent` being the filled part's two edges as percentages of the track, which is what tells "inside the range" from "outside" (a histogram bar is "in" when its bucket centre lies between the thumbs) without every consumer writing the same arithmetic. New exported type: `RangeSliderTrackSlotProps`.
- The range slider's arithmetic is public, as pure functions rather than a composable: `snapToRangeStep`, `rangeValueToPercent`, `rangePositionToValue`, `rangeThumbLimits`, `clampRangeThumb`, `normalizeRangeValue`, `nearestRangeThumb`, `rangeKeyTransition`, `rangeStepDigits` and `fractionDigits`, with the `RangeSliderMath` type — the same building blocks `RangeSlider` itself is built on, for a consumer building a range control this package does not ship.
- New per-component CSS variables, all documented in the README's Customisation table: `--eldra-range-thumb-size` (`1.25rem`), `--eldra-range-thumb-border-width` (`1.5px`), `--eldra-range-thumb-halo` (`0.25rem`) and `--eldra-range-track-height` (`0.375rem`). The gutter that keeps a thumb **and its focus ring** inside the control is `calc()`-ed from the thumb size and the two focus-ring tokens, so raising either (a `Carousel` ancestor sets `--eldra-focus-offset: 4px` and a custom property inherits) moves the reservation with it instead of clipping the ring.

- `defaultUnitFormat(options, extraOptions?)`, `formatUnit(value, options)` and `formatCurrency(value, locale, currency, narrowSymbol, maxFraction, minFraction?)` — options being `{ locale, unit, maxFraction, isCurrency, currency, narrow, minFraction }` (`src/utils/number-format.ts`, exported from the root entry with the new `UnitFormatOptions` type): one currency amount, and one number with a unit, formatted the way this package's own prices and currency fields format them — the currency's **narrow** sign (`"kr 2,800"` under `en-US`/`ISK`, not `"ISK 2,800"`; `"2.800 kr."` under `is-IS`; `"$28"` for dollars). For a consumer that has to put money in a sentence ("Add to cart · kr 2,800") rather than render a `<Price>`: a hand-built `Intl.NumberFormat({ style: 'currency' })` writes the wide sign, which no longer matches anything this package renders. All three are **ports of the private Eldra library's own helpers, and the canonical copy of them** — that library is expected to import them and delete its `unit-utils.ts` outright — so the signatures are its signatures rather than this package's usual options object, and for the arguments it passes the output is identical. `defaultUnitFormat` is the one that holds the rule (it returns the `Intl.NumberFormat`, and the other two are wrappers over it, exactly as that library's own two are), and it takes the same optional second `Intl.NumberFormatOptions` bag, applied last so it overrides anything the rule decided. The rule: `minimumFractionDigits` is `0` (so `28` is `"$28"`), `maximumFractionDigits` is `maxFraction` (default `2` whatever the currency — pass `currencyFractionDigits(currency, locale)` for the currency's own count), a currency carries `currencyDisplay: narrow ? "narrowSymbol" : "symbol"`, and a unit carries no `unitDisplay` at all. `minFraction` is the one addition to the ported signatures and it is **display-only — omit it to match input formatting**: a currency field shows what a person typed (`"$28"`), while a displayed price passes the currency's own count and gets `"$28.00"`, because a list in which one row reads `$96` and the next `$96.50` is not a column of money. It must not exceed `maxFraction`, and that pair is refused with a `RangeError` naming both rather than `Intl`'s own message blaming a `maximumFractionDigits` the caller never set. All three throw `RangeError` for a currency code, unit identifier or locale `Intl` rejects, as the originals do; `formatUnit` memoises its formatter per distinct shape while staying pure, and the two that return a formatter are uncached because the caller then owns its lifetime.
- `currencySymbol(currency, locale, narrow = true)` — the sign a currency is written with in a locale, on its own (`"kr"`, `"kr."`, `"$"`), read out of `formatToParts` rather than a code → symbol table, for a place that names a currency rather than formatting an amount in it. This package's own addition rather than a port, and it never throws: a currency with no sign distinct from its code in that locale (and a code `Intl` rejects) returns the code.

- `revalidating` on `Price`, `ProductCard` and `StockBadge`: a value that is already on screen while a fresher one is fetched keeps its text and its place, dimmed to the new `--eldra-revalidating-opacity` token (default `0.75`, from `tokens.json` — the deepest dim at which every colour these values are drawn in still clears 3:1 on every ground the package ships; below 4.5:1 for everything but `text` while the read lasts — raise it to `0.9` for 4.5:1 on `background` and `surface`, `0.94` for `surface-strong` too), with a `1em` spinner drawn beside it outside the component's own box — no width change, no layout shift — plus `aria-busy="true"` and a visually hidden `aria-live="polite"` region reading the new `updatingPrice` / `updatingStock` messages. Distinct from `loading`, which still renders the skeleton and wins when both are set; `ProductCard` passes the flag to its price and stock line and is otherwise unchanged. New parts: `spinner`, `srStatus` on `Price` and `StockBadge`.
- A refreshed value's **change** is eased as well as its waiting: a changed `Price` amount or compare-at, and a changed `StockBadge` status line, fade in over `--eldra-duration-base`. Enter only — the new value is in the DOM the instant the props change, in the same render as `aria-busy`, the dim and the spinner, and fades in from there; nothing fades out, so a stale value is never left on screen after the component has stopped saying it is busy. One element and one copy throughout, so nothing is added to the accessibility tree; no animation at all under `prefers-reduced-motion: reduce` (checked twice over: the media query, and the duration token `tokens.css` zeroes under it). A value on screen still never regresses to a skeleton. New parts, the inner spans the fade plays on: `currentValue` / `compareAtValue` on `Price`, `labelValue` on `StockBadge` — the dim stays on `current` / `compareAt` / `label` as before, so a `classes` override of those parts is unaffected.
- `--eldra-shadow-float` / `shadow-float`: a wider, softer shadow than `shadow-sm` for a sticky header once the page has scrolled (from `tokens.json`).
- `searchLoading` message (`'Searching…'`), used by `SearchBar` and `SearchModal` — see Fixed below.
- `SearchBar` / `SearchModal` draw a spinner beside the field while a request is in flight (the shared `Spinner`, on the same 300ms delay as the panel's own loading view) and mark the listbox `aria-busy="true"` while it is showing. New part: `busy`. Until now the loading state was three skeleton rows inside the panel and a hidden live-region line — nothing beside the field itself, so a slow search looked like nothing was happening.

### Changed

- **`NavMenu` panels open from the bar (WS-1277).** Mega panels and dropdowns now show their top third at once and unroll the rest as they fade in and drop 0.25rem into place (`animate-eldra-menu-in`, `duration-base`), instead of playing the popover entrance, whose growth from the top-left corner read as the panel sliding in from the left.

- **`NavMenu` card pictures take their crop from `--eldra-nav-menu-card-aspect`** (set inline from `cardAspect`) through their own class, rather than an inline `aspect-ratio`, so a theme's class on `cardImage`/`drawerCardImage` can crop them differently (WS-1277).
- **`Autocomplete` shows a single suggestion whose label is exactly the text.** It kept the panel closed for it; shown, the row confirms what was typed, and the panel is there again when the field is focused again.
- **`@eldrajs/ui/vee-validate`: typed fields no longer revalidate while typing.** A `Field*` used to validate on every change of its value, so once it had been touched (or the form submitted) its message followed each keystroke. `FieldInput`, `FieldTextarea`, `FieldCurrencyInput`, `FieldUnitInput` and `FieldSearchBar` now validate when they lose focus and when the form is submitted, and never in between: while a value is being typed no message appears, and a message already showing stays until the next blur or submit. The choice controls (`FieldCheckbox`, `FieldCheckboxGroup`, `FieldRadioGroup`, `FieldSwitch`, `FieldSelect`, `FieldMultiSelect`, `FieldVariantPicker`, `FieldQuantityStepper`) keep validating on each change. The `Form`'s error summary and `errors` slot prop now change at the same moments as the fields. Set `validate-on-value-update` on a typed field to get the old live behaviour back.
- **`Drawer` opens and closes with a short slide and fade of its panel** instead of sliding the whole viewport-wide root in, and no longer closes instantly. Tune it with `--eldra-drawer-slide` (default `2rem`), `--eldra-drawer-enter-duration` (400ms) and `--eldra-drawer-exit-duration` (260ms); reduced motion fades only. The `animate-eldra-drawer-in-*` classes are no longer on the root.
- **The skeleton shimmer is slower and softer**: one sweep over the first 1.8s of a 3s cycle, eased at both ends, then a rest, with the glare a soft band rather than a wash the width of the shape. It was a 1.4s `ease-out` sweep, back to back.
- **`Dialog` focuses itself on open, not its first control**, from the keyboard as from a tap, so a form dialog no longer opens with the caret (and, on leaving it, the blur validation) in its first field. `Tab` reaches the first control; mark a field `autofocus` to focus it instead. `useDialog` takes the same behaviour as `focusFirstControl: false`; `Drawer`, `Lightbox` and `SearchModal` are unchanged.
- **The focus ring moves out from the border as it fades in**, instead of fading in at full size: at rest it is a 1px transparent band against the border, and on focus it travels out past the 2px `focus-inner` infill to the 2px ring, over `duration-base`. The end state is unchanged. Drawn with `box-shadow` spreads, which render at fractional sizes, so the move is smooth.
- **Breaking: the components ship prebuilt, with `eldra:`-prefixed classes, below the app's utilities.** Every class a component renders is `eldra:`-prefixed (`eldra:px-4`, `eldra:hover:bg-primary`), and `style.css` / `components.css` put them in `@layer components`, below Tailwind's `utilities`. A class you set on a component (`class`, `classes`) is added beside the component's own and wins by layer, in every state (a plain `bg-*` also replaces the hover fill). An app's own Tailwind no longer restyles a component through a same-named utility or theme variable. `tailwind.css` no longer builds the components (its `@source` is gone): a Tailwind app imports `@eldrajs/ui/components.css` beside it. New entries `theme.css` and `utilities.css` (the two halves of `tailwind.css`'s Tailwind part). A test or stylesheet that selects a component by one of its utility classes must use the prefixed name (`.eldra\:px-4`); `data-part` is the stable hook.
- **Breaking: `cx`, `partClass` and `ClassValue` are no longer exported.** The components bind their classes with Vue's own `class`/`:class`, one class per concern on each element, and a consumer's class is added beside the component's own (it wins by layer) rather than merged. Use Vue's `:class` in your own markup, and `tailwind-merge` directly if you need to merge your own classes.
- **Breaking: the outermost element is styled with `class`, not `classes`.** The `classes` key for the element `class` already reaches is removed: `root` on almost every component, `Button`'s `container`, `Tab`'s `tab`, `Radio`'s `option`; write `class="…"` instead. `Container`, `Section`, `Icon`, `TablerIcon`, `VisuallyHidden`, `ChipGroup`, `ButtonGroup`, `TabPanel` and `Accordion` had no other part, so they no longer take `classes` (`ContainerPart`, `IconPart`, `SectionPart`, `TablerIconPart` and `VisuallyHiddenPart` are no longer exported). `Toaster` (teleported) and `LogoItem` (a linked one's root part is the inner `<a>`) keep `root`, and `NavMenu` keeps `drawerRoot`. On `Input`, `Textarea`, `UnitInput`, `CurrencyInput`, `QuantityStepper`, `Select`, `MultiSelect`, `SearchBar`, `SearchModal`, `Checkbox` and `Radio`, `class` now styles the root instead of the native control or trigger; every other attribute still goes to the control, and `classes.control` (or the trigger part) styles it. `Popover`'s `class` stays on the panel, with its other attributes.
- **Breaking: `@eldrajs/ui/scoped.css` is removed**; `components.css` now shares nothing with an app's Tailwind on its own. `provideEldraScope` stays: `data-eldra-scope` and `data-eldra-slot` are theming hooks.
- **`Button` fits its content by default (`w-fit`).** In a flex column or a grid cell it no longer stretches to the full width; pass `block` for that, or a width class (`w-full`, `w-auto`) in `class`, which wins over `w-fit`. `SiteForm`'s stacked submit keeps its full width below `@two-col`.
- **Colour changes fade instead of switching.** Hover, selection and other colour changes on every control with a focus ring now run over `--eldra-duration-base` (200ms) with the new `--eldra-ease-in-out` token, instead of `duration-fast` `ease-out`; the press scale stays `duration-fast`. Card title links, facet rows, radio cards, tab indicators and logo wordmarks get the same timing through the new `eldra-transition-colors` utility.
- **A controlled `Input` or `Textarea` shows its `modelValue`, not what was typed.** After an input event, and after every render, the native value is written back when it differs from the bound value (`Input`'s masked text), so a parent that refuses a keystroke or strips it (`'12a'` → `'12'`), now or on the next tick, sees the field match its model; the caret keeps its distance from the end. A `modelValue` bound without an `update:modelValue` handler now holds the field still, as a native controlled input does. Like `Checkbox`'s and `RadioGroup`'s `checked`.
- **`ToastVariant` gains `info`**: an exhaustive `Record<ToastVariant, …>` or `switch` over it needs an `info` case.
- **A ghost `Button` with `pressed`** draws the toggle fill (`surface-strong`, `border-strong`), as `outline` does.
- **A `Checkbox` with no label and no hint is its box alone**: no label column, no gap. Name it with `aria-label`.
- **A popup opened from inside a `Popover` or select panel no longer closes it** (a teleported part marked `data-eldra-overlay-owner` with the id of an element in the panel, or controlled by an expanded trigger in it).
- **`Enter` and `Space` on a `Popover` trigger open it.**
- **A press that starts inside a `Dialog`, `Drawer`, `Lightbox` or `SearchModal` panel and is released on the backdrop no longer closes it** (selecting text, dragging out of a field).
- **A programmatic `click()` on a `Popover`, `Select` or `MultiSelect` trigger opens it**; a click forwarded by a `<label>` still only focuses.
- **The focus ring composes with Tailwind shadows.** `eldra-focus` draws its infill in `--tw-ring-offset-shadow` and its ring in `--tw-ring-shadow` (`eldra-focus-inset`: `--tw-inset-ring-shadow`), and its `box-shadow` is exactly the list Tailwind's `shadow-*` utilities write, so a consumer's `shadow-*` on the same element keeps the ring and draws beneath it, even from the consumer's own later `utilities` layer, where it used to replace the ring. A `ring-*`, `ring-offset-*` or `inset-ring-*` utility now replaces the ring, as Tailwind's own `ring` does. `RangeSlider`'s thumb loses the `shadow-sm` that never painted under the ring, so it looks as before.
- **The inset focus ring sits against the element's edge, its gap inside it.** `eldra-focus-inset` and `eldra-focus-inset-always` swap their bands, so a select's search field, `SearchModal`'s field, underline `Tab`s and `QuantityStepper`'s parts no longer show a white band between their container's border and the ring.
- **A `Select` or `MultiSelect` panel's search field draws no focus ring.** It holds focus while the panel is open, so the inset ring framed it for as long as the panel showed.
- **A disabled `Select`/`MultiSelect` option is drawn muted, without the strikethrough**, and a multi-select's disabled selected box is `Checkbox`'s disabled checked box (`muted`, tick kept) instead of the `primary` fill. Recorded under Deviations.
- **A `MultiSelect` tag for a disabled option is fixed**: no remove button, and `Backspace` passes over it, as its row in the panel cannot be toggled either.
- **`MultiSelect`'s trigger lists as many labels as fit its width.** `maxSummary` takes `'fit'`, the new default: the labels before the "+N" pill are measured against the trigger and re-measured as it resizes, never fewer than one. Before the first measurement (and on the server) it lists two, as before. A number still lists exactly that many.
- **A `Select` or `MultiSelect` trigger keeps at least its placeholder's width once a value is chosen.** The value sits in one grid cell with an invisible copy of the placeholder (generated content, no text or accessible name), so a content-sized trigger no longer narrows when a short value replaces a long placeholder. A value longer than the placeholder still widens it.

- **`NavMenu`'s phone menu reads as two levels.** In both layouts a panel's links sit indented under a rule beneath their row (the new `drawerNest` part), and the top-level rows, links, accordion rows and section headings, are one height and type. `sections` headings are rows like the plain links rather than small capitals, so a section's last page and the next top-level link can no longer be mistaken for one list; a heading whose entry has a page is that link, and its panel then has no "overview" row. The drawer list no longer draws a top border under the header's own. Below 48rem, where a `Drawer` covers the screen, it no longer draws its inner-edge border either.

- **`NavMenu`'s drawer names its copies of the panel parts with a `drawer` prefix** (`drawerPanelLink`, `drawerGroupHeading`, `drawerOverview`, `drawerBadge`…), in `data-part` and in `classes` alike, so a bar panel's classes (`panelLink`, `columns`, `groupHeading`…) no longer reach the drawer's rows; move any drawer styling onto the prefixed keys. The `triggerIcon` part is now a `<span>` around the icon rather than the `<svg>` itself, so the `triggerIcon` slot's icon turns with it.
- **Icelandic prints the same everywhere.** Every number, price, date and list now formats through `@eldrajs/sdk/format`, a new dependency on `@eldrajs/sdk`, so Chrome and Cloudflare Workers (which ship without Icelandic locale data) print `2.800 kr.` and `12. sep. 2026` exactly as Node, Safari and Firefox do, and a server-rendered page hydrates without a mismatch. This replaces the Danish (`da-DK`) fallback, which matched Icelandic only for narrow currency signs and plain decimals. `formatDate` now builds and formats its date in UTC.
- **The wide currency sign is the default.** `Price`, `CurrencyInput` and `UnitInput` default `narrowSymbol` to `false`, and `RangeFacet` passes `false`: an English price reads `ISK 2,800`, not `kr 2,800`, which is also the Danish, Norwegian and Swedish krone. `is-IS` is unaffected (`2.800 kr.` either way). `formatCurrency` and `currencySymbol` keep the private library's narrow default.
- **`FilterPanel`'s price range fills its panel, and the en dash sits between the fields.** The track and histogram are inset by the thumb's radius (new `eldra-range-gutter-thumb` utility, swappable against `eldra-range-gutter` through `classes.group`) rather than by half a touch target, and the separator is a control-height box on the fields' own baseline.
- **Internal review wording is gone from every file this package ships, and the hygiene spec now guards against it.** Roughly two hundred doc comments, README paragraphs and test names attributed a rule to the review cycle or the planning document it came out of rather than stating the rule: the starter's `UiImage` props each named a numbered review pass and a numbered decision inside it, a dozen components named an operator's verdict as the authority for a deviation, and some fifty comments gave a prop's provenance as the private implementation document instead of the fact. None of it resolves to anything a reader outside the private planning repository has, and each one replaced the thing worth writing down. The comments now say what the rule is; where the attribution mattered it is a dated decision rather than an ordinal. `publicRepoHygiene.spec.ts` grew a third pattern family for that vocabulary — narrow on purpose, and its boundary is pinned by thirty sample sentences asserted in both directions, so the ordinary English senses this kit uses correctly (a short, non-blocking status message; a momentary pending transition; rounding a number to two decimal places) still pass — and its scan widened from this package's `src/` to **every** package's source, this package's `scripts/`, and the design spec, the trees the previous "the only tree not reached" claim had missed. This file's own "Task N" convention is unchanged and still exempt, for the reason that entry already gives; this entry deliberately describes the forbidden vocabulary rather than spelling it, exactly as the spec's own source does for the private npm scope.

- **No currency is guessed any more: `useEldraUiCurrency()` has no default code, and an amount with no currency is rendered as a plain number.** It answered `USD` for a store that had provided none, which is the one wrong answer available — a dollar sign in front of krónur is a *wrong* price, where a bare number is merely an incomplete one. It now returns `string | undefined`, and `Price` (and `ProductCard` through it) formats the amount through the same `Intl` path with `style: 'decimal'`: no symbol, and no code appended either, since there is no code to print. A code `Intl` **rejects** is unchanged — still the number plus the raw code (`"1,234 XYZ1"`), the one thing a reader can act on — and so is the minor-unit scale with no currency: 2, ISO 4217's own default and what `currencyFractionDigits` already answered for a code it could not use.
  - **Providing `undefined` is meaningful**, and different from not providing at all: it says this store has no currency, and nothing is logged. A store whose currency the platform has not published can now say so directly instead of providing `''` — a code `Intl` must reject — purely to decline one, which is what consumers had to do while the default stood. The retired `''` keeps working, and means the same thing, wherever a currency is read: through the provide, and through `Price`/`ProductCard`'s own `currency` prop, which a consumer that unwraps `CURRENCY_KEY` itself passes it down as.
  - **No provider at all** warns once per session in dev (never in a production build), naming `CURRENCY_KEY` / `provideEldraUiCurrency` so an unwired app is told rather than quietly shown dollars.
  - **`DEFAULT_UI_CURRENCY` is gone** from the root entry; there is no default currency for it to name. `DEFAULT_UI_LOCALE` stays — grouping and a decimal point are a formatting convention, not a claim about what the money is. The public `formatCurrency(value, locale, currency = 'USD', …)` util keeps its own positional default: it is a byte-identical port of the private library's helper, and that signature is the whole point of it.

- **`Carousel` takes one tab stop for the whole row.** A carousel whose slides hold their own links
  or buttons (a product row, a gallery of tiles, a linked hero figure) no longer puts its track in
  the tab sequence, and no longer leaves every card's controls in it: the **active slide** owns the
  single entry point, `Tab`/`Shift+Tab` move through that card's own controls in DOM order and then
  leave the carousel — never into the next card — and `←`/`→` move between slides from anywhere
  inside one, with `Home`/`End` for the ends. Focus follows onto the new slide and the track
  scrolls to it (clamped, never wrapping, instant under reduced motion); `Enter`/`Space` stay with
  the focused control. The arrow keys are never taken from an `<input>` of any type but
  `checkbox`/`button`/`submit`/`reset`/`image`/`file`/`color` — so the text-like types, and `radio`,
  `range` and `number` and the date/time family, each of which reads `←`/`→` itself (a native radio
  group moves its selection with them, so moving the row as well would fire two things on one key) —
  nor from a `textarea`, a `select`, `[contenteditable]`, an ARIA role that owns them (`combobox`,
  `listbox`, `radiogroup`, `slider`, `spinbutton`, `tablist`, `tree`, `treegrid`, `grid`, `menu`,
  `menubar`, `textbox`), media with controls, or an element marked `data-no-arrow-keys`. A checkbox,
  a submit button or a file picker owns no horizontal arrows, so the row still moves from one.

  Before this, tabbing past a twelve-card row took thirteen presses, with a double stop (the track,
  then immediately the first card's link) to start it — the spec's own Keyboard rule asks a
  composite widget for one stop and arrow keys inside. A carousel whose slides hold nothing
  focusable is unchanged: the track keeps `tabindex="0"` and `←`/`→` step it, which is also what
  `Lightbox`'s stage keeps. **If you assert on the track's `tabindex`, or on every card's link
  being tabbable, those assertions will change.** The composable owns `tabindex` on the slides and
  their controls now, so pass none of your own; `useCarousel` returns `trackFocusable` (bind the
  track's `tabindex` to it) and `focusItem` alongside the existing members.

  Focus lands on the slide's first **tab stop candidate**: rendered, outside `aria-hidden="true"`,
  not `disabled`, not at the author's own `tabindex="-1"`. A decorative `aria-hidden` image link
  ahead of a card's title link is stepped past rather than focused. A slide with no candidate at
  all — an unlinked figure, or one whose only focusable content is an author's `-1` focus target —
  becomes the tab stop itself (`tabindex="0"` while active, plus the package's `eldra-focus` ring),
  so a carousel is never left with no tab stop; a slide that holds a control has no `tabindex`
  written on it at all. Before the first client render — on the server, and with no JavaScript —
  the pre-enhancement shape stands: the track focusable, every card's link tabbable.
- New message `slideInstructions` — "Use the left and right arrow keys to move between slides. Press
  Tab to move within the current slide." `Carousel` renders it once per carousel as a visually
  hidden paragraph (new part: `instructions`) referenced by the **root's** own `aria-describedby`,
  so a screen reader hears the keyboard pattern on entering the carousel rather than once per
  slide. Rendered only in the model it describes (slides holding something focusable).

### Fixed

- **`NavMenu` marks one top-level entry as current (WS-1277).** A page that is its own entry and also a link in another entry's panel ("Ceramics" beside "Shop") marked both. The entry whose own link is the page wins; failing that, the first entry whose panel holds it.

- **`AccordionItem` no longer animates a panel that was open from the start (WS-1277).** The `toggle` a browser fires for a `<details>` created or hydrated open started the height animation from `0`, so every page load replayed the opening of an already open row, and where the page's animations did not advance (a background tab, a throttled preview iframe, a screenshot before the first frame) the panel stayed at height `0` with `overflow: hidden`, clipped, with the next row drawn over its content. Only a change of state animates now.
- **`UnitInput` and `CurrencyInput` read every amount with one parser (WS-1390).** A paste into a selection, autofill, a virtual keyboard or dictation, an IME composition and a decimal mark arriving without a key event are read like typing, so an amount is no longer read 10 to 1000 times off. The field still formats while typing, with the caret kept. A paste in the other convention is read (`1,000,000` into an Icelandic field is a million); a typed keystroke that would make the text unreadable is refused; text that cannot be read is kept and marked invalid instead of having its characters stripped. A currency without decimals (ISK) takes none, a `,00` tail is dropped and a non-zero fraction is invalid. An emptied field emits `min` (or `null` with `nullable`) at once instead of on blur. The keydown handling of `,`, `.`, Backspace, Delete and the arrow keys over separators is gone: deleting a separator deletes the digit beyond it.

- **`SearchBar` `autofocus` focuses after the page's own mount updates have rendered (WS-1277).** It focused inside `onMounted`, before updates other blocks queue in their mounted hooks had drawn, so the field was scrolled into view against a layout about to change and could end a pixel away from where the settled page puts it. It now focuses on the next tick.
- **`SearchModal` shows its results in Safari, and long results scroll.** The results area took no height in Safari, so the dialog drew only the field and the footer. In every browser, results taller than the dialog's max height were cut off instead of scrolling. The `results` part is now a flex column sized by its content (`flex-auto`, was `flex-1`), and the panel inside it fills it and scrolls (`flex-auto`, was `h-full`).
- **Opening a `Dialog`, `Drawer`, `Lightbox` or `SearchModal` no longer shifts the page sideways.** The scroll lock hid the page's scrollbar and the content widened into its space; `<html>` is now padded on the right by the scrollbar's width while a modal is open, added to any padding it already has and restored on close. Nothing changes with overlay scrollbars or on a page that does not scroll. A `position: fixed` element that spans the window pads itself with `--eldra-scrollbar-width` (under Added) to stay still too.
- **`Input` follows a `leadingIcon`, `prefix` or `suffix` slot given or taken away after mount.** The end padding and the slot's row were decided from the slots the field was mounted with, so a `<template #suffix v-if="…">` toggled later was not drawn.
- **A press on empty space in a `FieldWrapper` blurs the focused input again**, as on any other empty space. 0.3.4 cancelled that press, which kept the focus in the input; that change is reverted.
- **A field's 2px error boundary no longer splits into two lines at 90%, 110% or 125% zoom.** `Input`, `Textarea`, `UnitInput`, `Select`, `MultiSelect` (and `SearchBar`, `CurrencyInput` through them) draw the second line as the focus ring's resting band in `danger`, a `box-shadow` against the outside of the border, instead of a pseudo-element inset on the field's root. `eldra-field-invalid` now sits on the control (the input, textarea, select trigger, or the `MultiSelect` field holding inside tags), and `--eldra-field-invalid-radius` is gone. On focus the line moves out to become the focus ring.
- **`scoped.css` leaves a `Popover` or `Tooltip` trigger to the consumer.** The root is the slot host (`data-eldra-slot`) while the trigger is filled, so the consumer's own element keeps its border, padding and background instead of the kit's reset and utilities.
- **`Popover` finds its trigger inside a fragment**, so a wrapper can forward its own `<slot>` into `trigger`.
- **A dialog opened by a tap or click focuses itself, not its first control** (`Dialog`, `Drawer`, `Lightbox`, `SearchModal`, and `NavMenu`'s phone menu). Safari draws a focus ring on a control that script focuses after a tap, so opening the phone menu ringed its first link (or a logo in its header) as if the keyboard had moved there. A tap or click now focuses the dialog itself, ringed by nothing, and `Tab` goes on from there; a text field or a control marked `autofocus` still takes focus, and a dialog opened from the keyboard focuses its first control as before.
- **`Image` crops with `zoomOrigin: 'focal'` position the picture absolutely**, so the offsets resolve against the frame on every engine. Older Safari ignored a relatively positioned picture's percentage `top` inside a frame sized by `aspect-ratio`, drawing the top of the picture (a house's roof) instead of the cropped region.

- **`Textarea` hydrates without a mismatch.** It rendered `rows="3"` on the server, where `field-sizing` cannot be detected, and no `rows` in a browser that supports it, so every server-rendered page with a `Textarea` logged a hydration mismatch. It now renders `rows="3"` everywhere; `field-sizing: content` ignores it, so the box sizes as before.
- **`Image` with a `zoom` above 1 is sharp.** Under `fit: 'cover'` (the default) it multiplies every length in its effective `sizes` (the prop, else `media.sizes`) by the zoom, so the browser picks a `srcset` candidate for the magnified crop rather than for the frame, whose variant was up to `zoom` times too narrow. Write `sizes` for the frame as before; `fit: 'contain'` and a zoom of 1 leave it unchanged. See `docs/images.md`, "An art-directed crop".
- **A weight utility beside a type style now applies.** Most `text-*` type styles set the `font` shorthand, which Tailwind cannot place in its property order and so emits after every `font-*` weight utility: `text-body font-medium` rendered at 400. The type styles now set longhands and read their weight as `var(--tw-font-weight, <token>)`, so the weight utility wins in any order, a consumer's `classes` weight override included. Visible changes, each now the weight the component asks for: `NavMenu`'s bar entries and panel labels (500) and panel overview link (600); `Breadcrumb`'s current page (500) and ellipsis (600); `Rating`'s value, `Toast`'s action, `EditorPlaceholder`'s label, the search results' **See all** row, a selected single-`Select` option and a warning/danger option meta, `FilterPanel`'s checked colour and list labels (600); `SearchModal`'s **Cancel** and a selected `MultiSelect` option (500). `tabular-nums` beside a type style is no longer reset either: `QuantityStepper`'s value, `RadioGroup`'s card meta, the compact `Pagination` and the `CurrencyInput`/`UnitInput`/`RangeSlider` fields now print tabular figures. `LoadMore`'s button drops a `font-medium` the shorthand used to hide, so it stays at the outline button's 600.
- **`cx` merges the kit's own theme keys.** `shadow-float` and the `narrow`/`content`/`wide`/`tablet`/`two-col` container widths (`w-*`, `min-w-*`, `max-w-*`, `basis-*`) were unknown to `tailwind-merge`, so `cx('shadow-md', 'shadow-float')` kept both and a `classes` override landed beside the default instead of replacing it.
- **`Lightbox`** — the image sits centred with equal space above and below. Without a thumbnail strip the stage now has bottom padding matching the bar's height (4rem, 4.25rem below 48rem), where the image used to run to the bottom edge of the viewport.
- **`Drawer`** — the open dialog stretches between its pinned top and bottom edges instead of taking `100%` of the layout viewport, so a foot pinned to the panel's bottom edge (the filter drawer's **Clear all** / **Show N products**, the cart's **Check out**) sits at the bottom of the visible area on a phone — not under the browser's toolbar, and not above a strip of page.
- **`Tabs` no longer clips a focused pill's focus ring at the scrolling list's edge.** The tab list is `overflow-x-auto`, which forces `overflow-y` to compute `auto` as well, so it clips anything a tab paints outside its own border box — on every side, not just the two it scrolls on. The design spec's answer is padding on the list with a matching negative margin, and that was written as the literal `0.25rem` the two ring tokens add up to by default, leaving the ring flush against the clip edge with no slack: raise `--eldra-focus-offset` or `--eldra-focus-width` — a restyle, or simply a `Tabs` inside a `Carousel` slide, since the track sets `--eldra-focus-offset: 4px` and custom properties inherit — and the ring was cut off flat by the difference on three edges at once. The reservation is now `calc(var(--eldra-focus-offset) + var(--eldra-focus-width))`, per axis, with `scroll-padding` to match so the inline half cannot be scrolled out of the visible box; the list's rendered footprint is unchanged. The underline variant is untouched and reserves nothing, its tabs carrying the spec's own inset ring. Measured in a real browser with real `Tab` presses, in pixels (`tabsRing.browser.spec.ts`) — it needs Chromium, like the kit's other browser specs.

- **`Price` now formats through `formatCurrency`, so it writes the same sign and the same digits as every other currency in the kit.** Its formatter was built by hand, without the narrow display, so an Icelandic store's price read `"ISK 2,800"` on an `en-US` page while the `CurrencyInput` the operator typed that price into read `"kr 2,800"` — the same money in two signs, on the same storefront. One thing changes for a store, and it reaches `ProductCard` through its own `Price` as well:
  - **The sign.** The new `narrowSymbol` prop is `true` by default, the same default `CurrencyInput` already carried; pass `false` for the previous wide sign. This changes what a store sees only where its currency and content locale differ in their signs (`ISK` under `en-US`, `USD` under `is-IS`, `CAD`/`AUD` under `en-US`); a locale whose two signs are identical — `is-IS` writes `kr.` either way — is unaffected.
  - **The fraction digits are unchanged**, deliberately. The ported formatter's own rule is a maximum of `2` and a minimum of `0` — the rule a currency *field* wants, where it shows what a person typed — so `Price` passes `currencyFractionDigits(currency, locale)` as both, which is exactly what the currency's own `Intl` defaults gave before: `"$48.00"` is still `"$48.00"`, `"6.990 kr."` is still itself, and a three-decimal currency still prints three places. Only the sign moved.
- `SearchBar` / `SearchModal`: the live region announces the response as soon as it arrives instead of waiting out another 400ms. The debounce is the typing pause; once it has fired for a query, the response *for that query* replaces "Searching…" in the same tick the panel's rows change. A response arriving mid-pause still waits it out, and no longer restarts it.
- `SearchBar` / `SearchModal`: the live region no longer announces "No results for “q”" while a
  request for that query is still in flight. With `results` absent — the consumer's "nothing yet",
  which already drew the loading panel rather than the empty one — the region now announces the new
  `searchLoading` message, and the count (or a genuine "No results") lands when the response does.
  The visible panel was already right; the announcement contradicted it for as long as the request
  took.
- `Lightbox`: the thumbnail strip has room above the tiles for the current tile's outline, which the strip's own scroll container used to clip.
- `Carousel`: slide positions are measured relative to the track (the track is now positioned, and
  the slide-start math subtracts the track's own offset when a `classes.track` override removes
  that positioning). Previously `offsetLeft` was measured from the page, so on any page where the
  track sat away from the left edge the counter snapped back to the previous slide after each
  `next` while the track stayed where it was, and `goTo` overshot by the same offset.
- **`Carousel`: the ring reservation on the track is per axis now, and a block's own edge-to-edge
  bleed goes through `--eldra-carousel-bleed` instead of its own padding utilities.** The track
  reserves room for a slide's focus ring because `overflow-x-auto` makes it clip one; that
  reservation was a single `p-*`/`-m-*` pair, and a consumer passing a gutter through
  `classes.track` (`px-[gutter] … @tablet:px-0`) silently took the inline half of it away — `px-*`
  and `p-*` are different `tailwind-merge` groups, so both classes survived the merge and
  `padding-inline`, which Tailwind emits after `padding`, simply won. The visible result was a
  focused first card with its ring drawn on top and right and cut off flat down its left edge. The
  inline padding, its negative margin and the scroll padding are now one `max(var
  (--eldra-carousel-bleed, 0px), ring reach)` each, so a bleed composes with the reservation rather
  than replacing it, and the three can never fall out of step. **If you bled a track with your own
  `-mx-`/`px-`/`scroll-px-` utilities, set the variable instead** (`[--eldra-carousel-bleed:1rem]
  @tablet:[--eldra-carousel-bleed:0px]` through `classes.track`); a padding utility of your own
  still wins on that axis, and still costs the ring its room there.
- **`Carousel`: a focus ring a consumer puts on the slides with `classes.slide` is visible at last.**
  `eldra-focus` is keyed to the element's own `:focus-visible`, and in the roving model a slide that
  holds a control is not focusable at all — so that ring was fully declared, permanently at alpha 0,
  and could not appear on any interaction. The component now adds `eldra-focus-proxy`
  (`:has(:focus-visible)`) beside it whenever the slide's entry point is a control inside the slide,
  which is the same modifier `Checkbox` and `ProductCard` already draw their ring with. Exactly one
  element still rings: the component's own slide ring is only ever added to a slide that *is* the
  tab stop, and a card that brings its own ring draws it on the card.

- **Fix (2026-09-27, package bug): `Carousel`'s `perView` now actually reaches a consumer's CSS.**
  The track set `--eldra-carousel-per-view` through interpolated Tailwind arbitrary-property classes
  (`` `[--eldra-carousel-per-view:${n}]` ``, plus `@tablet:`/`@content:` steps), and Tailwind scans
  source *text* for class names — an interpolated value is never in it. A consumer's build emitted no
  rule for any of the three, the slide width formula fell back to `1`, and every carousel rendered
  one full-width slide (the starter's testimonials, product row, `split-carousel` hero and
  `carousel` gallery at once). The three numbers now arrive as an inline style on the track
  (`--eldra-carousel-per-view-base`/`-md`/`-lg`) and the breakpoints are static CSS: the new
  `eldra-carousel-track` utility. **Breaking for a direct caller of the composable's helper:**
  `carouselPerViewClasses` is replaced by `carouselPerViewStyle`, which returns the style object
  instead of a class string, and a track built by hand needs the `eldra-carousel-track` class.
  `Lightbox` moved with it. Consumers of `<Carousel>`/`<Lightbox>` themselves need no change, and
  `--eldra-carousel-per-view`/`--eldra-carousel-gap` are still the variables to override.
- **Fix (2026-09-27): `Breadcrumb`'s expand focus move works with a component `linkAs`.** After the
  ellipsis is activated, focus moves to the first revealed link; with a component `linkAs` (a
  `NuxtLink`/`RouterLink` wrapper) Vue's `:ref` gives a component instance rather than an element, so
  the previous `HTMLElement` cast reached a `focus()` only when the component happened to expose one
  and did nothing at all otherwise. The package now prefers a component's own exposed `focus()` and
  falls back to its `$el`, so the guarantee is the package's rather than the consumer's.
- **`classes` parts given an array are flattened, and warned about in dev.** `classes: { root: [...] }`
  used to render an array's *indices* as class names (`class="0 1"`), silently replacing the classes
  that were written with two that style nothing. `cx` now flattens one the way Vue's `:class` array
  syntax does, and `partClass` emits a single `console.warn` naming the component and the part under
  `import.meta.env.DEV` (production carries neither the message nor the check). One class string per
  part is still the contract — the type is unchanged.
- **`formatDate` takes an options argument** (`FormatDateOptions`, also exported): the
  `Intl.DateTimeFormatOptions` subset `day`/`month`/`year`/`weekday`, where an omitted key keeps the
  default `12 Sep 2026` style rather than dropping that part — so `{ month: 'long' }` is a one-key
  change to the long form. Never-throwing as before, now including the options themselves: a value
  outside `Intl`'s own enums falls back to the default style and warns once in dev instead of
  throwing a `RangeError` out of a `computed`.
- **`VariantPicker` takes a `legend` prop separate from `name`.** A page rendering more than one
  picker has to give each a unique radio-group `name`, which until now also became the visible
  legend — and, since a `<fieldset>`'s `<legend>` is the group's accessible name, what a screen
  reader announced. `legend` is the human label, `name` stays the grouping key, and `name`'s own
  behaviour is unchanged whenever `legend` is absent.

- **Fix (2026-09-27, package bug): `@content:`/`@wide:`/`@narrow:` container-query variants now
  actually compile.** `tailwind.css`'s `@theme` block declared `--container-narrow`/`-content`/
  `-wide` as `var(--eldra-container-*)`, but a `@container` condition cannot reference a custom
  property — Tailwind silently dropped all three variants instead of erroring, so `Container`'s own
  `@content:` desktop gutter, and every starter block's `@content:` layout, never engaged (the
  starter's footer, for example, shipped its mobile layout at any width). The three theme keys are
  now literal lengths (40rem/64rem/80rem, matching `eldra-starter-spec/tokens.json`), and
  `Container`'s own `width` prop reads three new dedicated `eldra-container-{narrow,content,wide}`
  utilities instead of Tailwind's now-literal `max-w-narrow`/`-content`/`-wide`, so a consumer can
  still restyle a block's width at runtime by setting `--eldra-container-{narrow,content,wide}`. See
  the README's Deviations entry for the full mechanism.
- **Fix (2026-09-26, operator report: "we are not able to drag on a card, we have to place the
  cursor between cards"): `Carousel`/`Lightbox` pointer drag now starts on any pointer press inside
  the track — a slide's own link or button included — not only the track's bare background.** The
  previous fix bailed out of tracking a pointerdown on any link/button/`role="button"`, which is
  exactly why a `ProductCard`'s card-covering title link swallowed every drag attempt; now only an
  editable/range control (`input`, `textarea`, `select`, `[contenteditable]`, `input[type="range"]`)
  or an explicit `data-no-drag` opt-out is excluded. The pointerdown itself is never
  `preventDefault()`ed (the previous fix did this on every qualifying press, which is what also
  suppressed a slide's own focus/click below the drag threshold); a text selection the bare
  `mousedown` already started is instead cleared the instant the gesture actually crosses the
  threshold. The click a mouse drag fires on release is still cancelled, but only after a real
  drag — a sub-threshold press still clicks or navigates normally, on a link or button exactly as it
  did on plain track background.
- **`Accordion` animates height on expand and collapse** (operator, 2026-09-26): opening plays a
  `Element.prototype.animate` height transition from `0` to the panel's measured content height
  (`--eldra-duration-base`/`--eldra-ease-out`), driven by the native `toggle` event so a
  browser-forced open (find-in-page revealing a match inside a closed panel) animates too, with no
  click involved. Closing intercepts the summary's `click` (and the `Enter`/`Space` activation the
  browser converts into one) to play the same animation in reverse
  (`--eldra-ease-in`) before flipping `open` itself, so `modelValue`/`toggle` still fire at exactly
  the point they did before. The existing opacity fade is unchanged and runs alongside. Reduced
  motion skips the height animation entirely, the same way `useCarousel`/`Tooltip` check it. An
  exclusive-`name` group's sibling closed by another item opening still closes instantly, with no
  collapse animation of its own — see the README's Deviations entry for the full account.

- **`Breadcrumb` items sit closer together** (operator, 2026-09-26): the list gap is 0.25rem and the chevron carries 0.125rem on each side (1.5rem between words instead of 2rem).

- **Fix (2026-09-26, operator report): `Carousel`/`Lightbox` pointer drag and touch swipe actually
  work; no text selection while dragging; `Breadcrumb` separator chevron enlarged.** The track's
  `scroll-smooth` was fighting the drag's own instant `scrollLeft` writes (each one started an
  animation the next write interrupted) — `data-[dragging=true]:scroll-auto` now rides the same
  `data-dragging` attribute as `snap-none`, with a forced reflow before the release snap so it still
  animates. `touch-action` changes from `touch-pan-y` alone to `touch-pan-x touch-pan-y`, restoring
  native horizontal touch-swipe panning that `pan-y` alone left with no native handler. A mouse drag
  no longer highlights text: `onTrackPointerDown` now calls `preventDefault()` once a drag may
  start, and `document.documentElement`'s own `user-select` is suppressed for the drag's duration
  (the pointer can leave the track), restored on release. `Breadcrumb`'s separator chevron grows
  from `size-1.5` (0.375rem, the spec's own number) to `size-4` (1rem) — see the README's Deviations
  entries for both.
- **Batch fix (2026-09-26): `Breadcrumb` separator alignment for every position (including a
  wrapping current-page title); `Carousel`/`Lightbox` pointer drag now also ends on
  `lostpointercapture`; `Tooltip` no longer treats Enter/Space typed inside an editable trigger as
  activation.** `Breadcrumb`'s separator no longer branches its class recipe by position — every
  separator is now the same fixed 24px (`h-6`) top-pinned flex frame around the chevron, and the
  current-page `<span>` carries the same `target-min` frame the trail links use, so a separator's
  vertical position no longer depends on which kind of sibling it precedes (see the README's
  Deviations entry for the geometry). `useCarousel`'s pointer drag now also listens for
  `lostpointercapture` — capture can be revoked with no preceding `pointerup`/`pointercancel` (an
  OS edge-swipe gesture, another element stealing capture) — ending the drag exactly like
  `pointercancel` does: snapping to the nearest slide, clearing `data-dragging`, resuming autoplay.
  `Tooltip`'s `onRootKeyDown` now only treats `Enter`/`Space` as activation when the event's own
  target is button/link-like (`button`, `a[href]`, `[role="button"]`, `[role="link"]`, `summary`),
  never an editable one (`input`, `textarea`, `select`, `[contenteditable]`) — a `role="description"`
  tooltip on a text input no longer disappears for the rest of the focus session after the first
  space or Enter typed into it.
- **`Tooltip` hides after pointer activation; focus holds only when keyboard-visible** (operator
  report, 2026-09-26: "hover and click the element, the tooltip gets stuck and does not disappear
  on hover-out"). `focusWithin` counted any `focusin` toward the spec's "focus within it", and a
  mouse click also focuses its target, so `mouseleave` alone could no longer hide the bubble.
  `wantsOpen` now reads a new `keyboardFocusWithin`, gated on `element.matches(':focus-visible')`
  behind a `supportsFocusVisible` feature test with a same-page keyboard/pointer fallback flag for
  where `:focus-visible` cannot be trusted (`supportsFocusVisible.ts`, mirroring `Textarea`'s
  `supportsFieldSizing`). Activating the trigger (`pointerdown`, `click`, or an `Enter`/`Space`
  `keydown`) now also dismisses the tooltip exactly like `Esc` does, clearing again on the next
  hover or the focus actually leaving — see the README's Deviations section.
- **`Carousel` and `Lightbox` gain pointer drag (operator fix).** Touch already swiped the track
  for free through native scroll-snap; mouse/pen dragging the track now does too. `Carousel` gets
  a `draggable` prop (default `true`); `Lightbox` inherits it through `useCarousel` unchanged, on
  its image stage (thumbnails unaffected). A drag past a 6px threshold suspends scroll snapping
  (`cursor-grab`/`cursor-grabbing`, `touch-pan-y` so a touch page-scroll still works) and moves
  `scrollLeft` with the pointer; release snaps to the nearest slide, biased one slide further by a
  fast flick (> 0.5 px/ms), and cancels the click that would otherwise follow the drag. Starting a
  drag on a slide's own link/button is left alone entirely, so its click still works regardless of
  how far the pointer moves. Autoplay pauses for the span of a drag and resumes after, without
  flipping the Pause/Play label; reduced motion still snaps instantly. `index`/`update:index` and
  the arrows/keyboard are unchanged.
- **Operator fix (2026-09-26): links underlined at rest by default; `Breadcrumb` separator
  geometry.** `Link` now underlines every variant at rest, including `standalone` — WCAG 2.2 F73 /
  1.4.1 — with a new `underline` prop (default `true`) whose `false` value restores the old
  standalone-only, hover-appears shape for a navigation bar whose own design removes the rest-state
  underline. The same underline-at-rest change reaches `Breadcrumb`'s trail links and the stretched
  title links `ContentCard`, `FeatureCard` and `ProductCard` build on `stretchedLink.ts` — see the
  README's Deviations entries for the full reasoning; `LogoItem`'s link and `Rating`'s linked
  variant were reviewed and left unchanged. Separately, `Breadcrumb`'s separator chevron no longer
  sits above the baseline before a link: it was centred with a fixed `mt-1.875` sized for a plain
  text line, applied even before a `target-min` (1.5rem) link or the ellipsis button — it now uses
  `align-self: center` there instead, keeping the old fixed offset only before the trail's final,
  possibly-wrapping current-page item.
- **Fix: closed modal dialogs (`Dialog`, `Drawer`, `Lightbox`, `SearchModal`) rendered their full
  box instead of nothing.** Each root's own `display` utility (a bare `flex`, or nothing at all)
  overrode the UA stylesheet's `dialog:not([open]) { display: none }` — an author `display` rule
  always beats a user-agent one in the cascade, regardless of specificity, so the closed `<dialog>`
  kept its box on screen (most visibly, a `Drawer`'s `Cart` story: "opens as a dialog; once closed
  it just sits on the right-hand side"). Every modal root now carries `hidden open:flex`
  (`Drawer`/`SearchModal`) or `hidden open:block` (`Dialog`/`Lightbox`, whose roots never used
  `flex` — `open:flex` there measurably narrows the panel at small viewports, a flex item's default
  shrinking fighting the UA `dialog:modal` rule's own `max-width`; `open:block` does not) instead —
  `hidden` sets `display: none` unconditionally, `open:<value>` only wins once the `open` attribute
  is back, by specificity, both being the same author origin.
- **Modal stacking is now allowed, superseding the design spec's "Never stack two modals" rule**
  (operator override; see the README's Deviations entry for the full reasoning). A modal may open
  another modal on top of it — `Drawer`'s new `StackedConfirm` story is a cart drawer whose
  "Remove" opens a confirm `Dialog` — with `Esc` and a backdrop click acting only on the topmost
  one; a lower modal stays open, untouched, until the one above it closes. `dialogStack.ts` changed
  from a single slot that refused a second `showModal()` to a stack: opening pushes, closing pops,
  `TOAST_HOST_KEY` and the scroll lock both track/hold for the stack rather than one dialog.
  Closing the top returns focus to whatever was focused in the modal underneath, for free (the
  existing per-instance opener capture already worked this way).
- **Plan 3 final review fixes.** `Dialog`/`Drawer`/`Lightbox` default `modelValue: undefined`
  (not a literal `false`), so an uncontrolled instance is genuinely self-managing instead of
  permanently "controlled" the moment a parent stops binding `v-model` — see `useControllableModel`'s
  own doc comment. A programmatic close (a parent setting `modelValue` to `false` directly) now
  reports `close("programmatic")` instead of a stale reason left over from an earlier close via the
  close button; `Drawer`/`SearchModal` inherit it through `useDialog`. `Pagination`'s compact status
  ("Page 2 of 12") bolds the page numbers by splitting the translated sentence on digit runs,
  message contract unchanged. `Carousel`'s `Play` button no longer re-arms autoplay under reduced
  motion. `Toast`/`Toaster`'s types (`ToastProps`, `ToasterProps`, `ToastPart`, `ToasterPart`,
  `ToastVariant`, `ToastAction`) are now exported from the root entry, closing the one gap in an
  index-order guard that now checks every component directory has a matching type-export block. The
  component value-export list in `src/index.ts` is fully alphabetical (`Pagination`/`Popover`,
  `Toast`/`Toaster`/`Tooltip`), guarded going forward. The README's per-component CSS-variable table
  was accidentally duplicated (both copies incomplete) by an earlier change; merged into one
  complete table, with a guard that fails on a second copy or a duplicated row. `@eldrajs/ui —
  everything, without vue`'s size budget is raised to 80 kB (the real, tree-shaken cost of twelve
  overlay/navigation components — see `.size-limit.cjs`'s own comment), alongside a new
  `Badge`-only 12 kB budget that keeps tree-shaking itself guarded. Internal plan/task references
  ("Task 11", "plan-3 Task 3") are reworded to plain design-decision language throughout the shipped
  source, README and starter; `publicRepoHygiene.spec.ts` now catches a bare reference like this
  too, not only an artifact filename. `Tooltip` warns in development when its ARIA graft
  (`aria-labelledby`/`aria-describedby`) does not reach the DOM — a slotted trigger with
  `inheritAttrs: false` whose own template rebinds the attribute after `v-bind="$attrs"`
  (`Input`/`Textarea`/`Select`/`Switch`/…) silently overwrote it — and documents the trigger
  contract this implies. `Tabs`' `v-model` is now tested through the slot-children API, not only
  `items`; manual activation gained a direct Enter/Space selection test.
- **Task 13 (starter, docs, closing) for the "overlays, navigation and feedback" sub-project.** The
  starter (`examples/starter-nuxt`) drops its last hand-rolled overlay/navigation primitives:
  `UiAccordion.vue`/`UiAccordionItem.vue`, `UiDialog.vue`, `UiDrawer.vue` and
  `UiTabs.vue`/`UiTab.vue`/`UiTabPanel.vue` (plus their stories and `__tests__`) are deleted, and the
  composables only they used (`useAccordion`, `useCarousel`, `useFocusTrap`, `useScrollLock`,
  `useTabs`, plus `test/useFocusTrap.spec.ts`/`useScrollLock.spec.ts`) go with them. Every block that
  used them now imports the package component directly: `faq` → `Accordion`/`AccordionItem`;
  `gallery`'s lightbox → `Lightbox` (its own images now carry `width`/`height`, falling back to the
  demo assets' real 1600×1000 where a media item has none) and its `carousel` variant, and
  `testimonials`' `carousel` variant, → `Carousel`; `navigation`'s mobile menu → `Drawer`, moved to
  `side="left"` (the package's own convention for a menu drawer, `right` being for a cart/filters/
  quick-view sheet — the hand-rolled version used `right`). No block in this starter has a search
  trigger or toast-like feedback, so `SearchModal` and `Toaster` are not wired in; `UiTabs`/`UiDialog`
  had no block usage to move either, only the files to delete. `UiImage.vue` stays — it carries
  Studio's own image-framing contract, not a duplicate of anything this package ships (see the
  README's Deviations entry). `test/support/dialog.ts` (the `showModal`/`close` polyfill) stays too:
  the starter's own vitest config still runs on jsdom, which — unlike the package's own happy-dom
  suite — implements neither method natively, regardless of which component now calls them.
  `app/i18n`'s `gallery.previous`/`.next`/`.imageOf`/`.open`, `carousel.previous`/`.next`/`.slideOf`
  and `dialog.close` keys are removed (dead: `Lightbox`/`Carousel`/`Dialog` carry their own English/
  Icelandic vocabulary now); `gallery.viewer` and `testimonials.carousel` replace them as the two
  blocks' own fallback accessible names for when they have no heading to use instead. Previews
  regenerated for the four changed blocks (`faq`, `gallery`, `navigation`, `testimonials`).
  `README.md`: fixed a merge artifact in the Composables section that left two contradictory,
  partially-duplicated sentences about which modal surfaces `useDialog`/`useToast` are shared by
  (`Drawer`/`Lightbox`/`SearchModal`, all three, now that all three have landed); `Accordion`'s
  Deviations-adjacent ordinal ("the first component of the sub-project") is now `Task 6`, matching
  every sibling entry's own "Task N" convention, and `SearchModal`'s entry gained the `Task 12`
  reference every other component in this sub-project already carries. `docs/starter-kit.md` now
  describes the starter's primitives as package components throughout, with `UiImage` named as the
  one exception and why.
- **`SearchModal`** — Task 12 of the "overlays, navigation, feedback" sub-project. Puts the Search
  bar's field, results panel and listbox inside a native `<dialog>`,
  opened by a consumer's own trigger or by `/`/`⌘K`/`Ctrl+K` from anywhere. Built on `useDialog`
  (the same shared modal contract `Dialog`/`Drawer` use) and the reused `SearchResultsPanel`/
  `useListbox` pair (`SearchResultsPanel` gained a `flat` prop for this: no floating position,
  border, shadow or open animation of its own). Properties mirror `SearchBar`'s data props
  (`results`, `loading`, `recent`, `popular`, `showRecent`, `resultTypes`, `placeholder`, `action`,
  `shortcut`), plus `ariaLabel` (the dialog's own accessible name, default `messages.search`) and a
  named `query`/`update:query` v-model distinct from the open/closed `modelValue`. Recent searches
  share `SearchBar`'s own `localStorage` key. `/` opens it only while no `SearchBar` on the page
  owns that key, and `⌘K`/`Ctrl+K` always opens it — `shortcutOwner.ts` gained a `kind` parameter
  (default `'/'`, so every existing call is unchanged) for the independent `⌘K` queue. `Esc` is the
  spec's own three steps (clear the active option; clear the query; close), handled by a listener on
  the dialog's native `cancel` event rather than `useDialog`'s `onCancel` (which cannot prevent the
  close that always follows it). The dialog is `min(40rem, 100vw - 2rem)` wide, 8vh from the top,
  full screen below a 48rem *viewport* (`eldra-search-modal-width`/`-max-height`/`-position`, the
  same bundled-media-query technique `eldra-drawer-width` uses). `README.md` gained the
  `SearchModal` Customisation row and nine Deviations entries; `docs/ui.md`'s "Navigation, overlays
  and feedback" list gained a `SearchModal` bullet.
- **`Popover`** — an operator addition beyond design spec 1 (plan 3 task 5), for the private
  component library's own `Popover`/`Dropdown`: a generic non-modal trigger + floating panel for
  menus, filters and dropdowns, built on `usePopover` (`Select`/`MultiSelect`/`SearchBar`'s own
  shared machinery — the "only one open at a time" registry, `useOverlay`'s closing rules,
  `useFloating`'s positioning, the teleport, the pointer latch), one level more generic: it draws no
  listbox of its own and joins the same registry, so opening it closes an open `Select` and vice
  versa. Parts `root` (a `display: contents` wrapper), `trigger` (not drawn — the consumer's own
  element, wired through a scoped slot: `{ open, toggle, attrs }`, `attrs` carrying `id`, `type:
  'button'`, `aria-haspopup`, `aria-expanded`, `aria-controls` and the click/pointerdown pair for
  `v-bind="attrs"`, mirroring the private library's own `#trigger="{ triggerAttrs }"` shape) and
  `panel` (the floating box, teleported and positioned exactly like `Select`'s). The panel carries no
  default `role` — a consumer's own fallthrough attrs (`inheritAttrs: false`) land on it directly
  (`<Popover role="menu">`), and `ariaLabel` sets its `aria-label`. `tabRedirect` is always on;
  opening moves no focus into the panel (the private library's own `focusOnOpen: false` default).
  `modelValue` (two-way), `placement` (`useFloating`'s own vocabulary), `matchWidth`, `teleport`
  (`boolean` only — no custom-selector target for this addition). `README.md` gained the `Popover`
  Customisation row and an Additions entry; `docs/ui.md`'s "Navigation, overlays and feedback" list
  gained a `Popover` bullet (and lost a stray duplicate heading line left over from an earlier
  merge).
- **`Pagination` and `LoadMore` — Task 9 of the "overlays, navigation, feedback" sub-project.**
  - `Pagination`: numbered links (previous/next, page numbers collapsing to "…" past `siblings`
    pages on each side of the current one, first and last always shown) with a compact "Page 2 of
    12" alternative, switched by a `@container` query on the pagination's own root — not the
    viewport — from 48rem of its own width; `compact` forces the compact form regardless of width.
    Renders nothing at all with one page or fewer. With `hrefForPage` (page → URL), every control
    is a real `<a href>` (`rel="prev"`/`rel="next"` on the ends, `linkAs` for a router component,
    the same contract `Link`'s own `as` uses — named `linkAs` rather than `as` because this
    component's root is spec-fixed, the same reason `ContentCard`/`FeatureCard`/`ProductCard`'s
    own title-link prop is `linkAs`); without it, the controls are `<button type="button">`s that
    emit `update:page` instead. Parts: `root`, `list`, `item`, `page`, `current`, `ellipsis`,
    `prev`, `next`.
  - `LoadMore`: a live "Showing 24 of 96 products" status (`role="status" aria-live="polite"`), a
    decorative progress meter, and an outline button that hides once `shown` reaches `total`,
    stays clickable and shows a spinner while `pending` (the same "still clickable, the action is
    already under way" rule `Button`'s own `loading` state follows), and is `aria-describedby` the
    status. Emits `load`. Parts: `root`, `status`, `button`.
  - New messages: `pagination`, `previousPage`, `nextPage`, `pageN(n, current?)`,
    `pageOfTotal(page, total)`, `showingOf(shown, total, noun)`, `loadMore` — in both `en-US` and
    `is-IS`.
- **Final whole-branch review fixes for the "display, commerce and layout" sub-project.**
  - `formatDate` (`src/utils/date.ts`) never throws now: a malformed, empty or calendar-invalid
    date (`'2026-02-30'`) returns `null` instead of an Invalid Date/`RangeError`, and `ContentCard`
    renders no `<time>` at all for one rather than a fabricated `"Jan 1, 1900"`.
  - `Skeleton` gained a `busyLabel?: string | null` prop (spec :3340): with one given, the root is a
    named live busy region (`role="status"`, `aria-busy="true"`, `aria-label`, every shape
    individually `aria-hidden`); without it the root stays plain `aria-hidden`, as before.
    `ContentCard`'s own loading state is now a named `role="group"` region too, matching
    `ProductCard`'s existing treatment.
  - Removed every internal SDD planning-artifact reference (numbered task/fix filenames and their
    review reports, and the private planning repo's own directory path) from shipped files,
    including one that named a full private-repo path in
    `examples/starter-nuxt/app/components/ui/UiImage.vue`. `src/__tests__/publicRepoHygiene.spec.ts`
    now fails on any of those patterns in `src/`, `README.md`, `CHANGELOG.md` and the starter's
    `app`/`blocks` directories.
  - `ContentCard`/`FeatureCard`/`ProductCard`'s title-link prop is now **`linkAs`**, not `as` — the
    card's own root is spec-fixed, so `as` was ambiguous with `Badge`/`Container`/`Section`'s `as`,
    which picks the root tag itself. Breaking, pre-release.
  - `Section.label` and `ChipGroup.label` are now **`ariaLabel`** — both are accessible-name-only
    props, and `label` means visible text everywhere else in this package. Breaking, pre-release.
    The starter's own `[...slug].vue` not-found `Section` switched from `:label` (duplicating a
    visible `<h1>`) to `:labelled-by` pointing at it.
  - `ProductCard` now consumes `card/stretchedLink.ts`'s shared `CARD_FOCUS_PROXY`/
    `STRETCHED_LINK`/`STRETCHED_LINK_OUTLINE` instead of a hand-rolled copy of the same classes, and
    wraps its composed `Price`/`Rating`/`StockBadge` in their own `<div data-part="…">` (the same
    convention already used for `Image`'s `media` wrapper) so each child's own `data-part="root"`
    survives instead of being overwritten by the parent's fallthrough attribute.
  - `ProductCard`'s sale badge no longer renders (a fabricated "−0%") for `badge: { variant: 'sale'
    }` with no real discount.
  - `Price`'s `srLabel` part is renamed **`srText`**, matching `Avatar`/`LogoItem`'s naming for the
    same visually-hidden-text concept. `StockBadge`'s `out` level now reads the shared `soldOut`
    message key instead of a separately-translatable `stockOut` (identical string in both locales).
  - `AvatarGroup` warns once in dev when `max` is out of the 0–3 range it clamps to, matching the
    package's existing override-warning convention; `Chip`'s leading `Avatar` scales its icon/
    initials fallback down to the chip's own leading size instead of leaving them sized for a 2rem
    circle, and now passes `label` as the `Avatar`'s `name` so a broken image falls back to initials
    rather than the generic icon.
  - `frameAspectRatio`, `formatDate`, `useSlotPresence`, `useHeadingTag`/`HeadingLevel`,
    `roundRatingToHalf`/`ratingStarStates`, and `initialsFromName` are now exported from the root
    entry, matching their plan-1 peers (`cx`, `mixToward`, `useUiId`, …); `tagRecipe`/`listFormat`
    stay internal (class strings and a join helper, not public API).
- **`Toast`, `Toaster` and `useToast` — Task 3 of the "overlays, navigation, feedback" sub-project.**
  A brief, non-blocking status message in a fixed bottom-right region (design spec's Toast
  section): `useToast()` is a module-level queue (`show`/`dismiss`/`clear`/`toasts`), callable from
  anywhere, not only from a `Toaster`'s own subtree; `Toaster` is the one host an app mounts once
  (`<Toaster />`, no props required) and owns every timer, the region's placement, and rendering the
  queue. `show({ variant, title, text?, action?, duration?, id? })` resolves `variant` (default
  `"success"`) and `duration` together — `success` 6000ms, `warning` 10000ms, both overridable,
  `danger` always `0` regardless of what is passed (never auto-dismissed); an `id` dedupes (a second
  `show()` with the same `id` replaces that toast in place rather than adding a second one); at most
  three toasts queue at once, the oldest evicted when a fourth arrives. Parts (`data-part`): `Toast`
  — `root`, `icon`, `title`, `text`, `action`, `close`; `Toaster` — `root`, `list`. Every timer pauses
  while the pointer is over the stack or focus is inside it, and resumes for whatever time was left;
  `Esc` closes only the toast that holds focus (its `keydown` handler also `preventDefault()`s, so a
  toast teleported inside an open `Dialog` does not also close the dialog behind it — see the
  Deviations entry). Two live regions, never nested: non-danger toasts render inside an always-
  present `role="status" aria-live="polite"` `list`; a danger toast is `role="alert"` on `Toast`'s
  own root, rendered as a further direct child of `root`, a sibling of `list`, never inside it.
  While a modal `Dialog` is open, `Toaster` teleports its region into that dialog's own element
  (`TOAST_HOST_KEY`, from Task 1's `dialogStack`) instead of `<body>`, so a toast raised mid-flow is
  never inert behind it. `useToast` is SSR-safe: no `window`/`document` access and no timer starts
  outside `Toaster`. New `tailwind.css` utilities: `eldra-toast-width` (the region's own width,
  capped at `100vw - 2rem`), `text-toast-title`, and the `eldra-toast-in` entrance keyframes (fade +
  0.5rem rise over `duration-base` `ease-out`; reduced motion needs no second keyframe — the zeroed
  duration token already produces no movement) — all registered in `src/utils/cx.ts`'s merge groups.
  New messages: `dismissNotification` ("Dismiss notification", the close button's name, distinct
  from the generic `close`), `notifications` (the region's `aria-label`), in both `en-US` and
  `is-IS`. `README.md` gained the `Toast`/`Toaster` Customisation rows, a `useToast` Composables
  write-up, and four Deviations entries (no exit animation, `Toaster`'s two-part anatomy despite the
  danger group, `list`'s `hidden`-while-empty collapse, and the Escape `preventDefault()`).
- **`Dialog` and `useDialog`/`dialogStack` — Task 1 of the "overlays, navigation, feedback"
  sub-project, and the foundation `Drawer`, `Lightbox`, `SearchModal` and the `Toaster` build on.**
  `Dialog` is a small modal window for one decision or a short form (design spec's Dialog section):
  a native `<dialog>` opened with `showModal()`, no `role="dialog"` anywhere and no custom focus
  trap — a modal `<dialog>` already makes the rest of the page inert and already contains
  `Tab`/`Shift+Tab` to its own controls for free. Parts (`data-part`): `root`, `panel`, `header`,
  `title`, `close`, `description`, `body`, `footer`; slots `default` (body) and `footer`; props
  `modelValue` (two-way), `title` (required, the `<h2>`/`aria-labelledby`), `description`
  (`aria-describedby`, omitted for a form body), `size` (`sm` 24rem / `md` 32rem, both capped at
  `100vw - 2rem`), `dismissable` (default `true` — a backdrop click only), `messages`, `classes`;
  emits `update:modelValue`, `cancel` (the native `cancel` event, before the dialog actually
  closes), `close` (with how: `"escape"`, `"backdrop"`, `"button"`, or an action value passed to
  the exposed `close(returnValue)` method — `<Dialog ref="dialogRef">` then
  `dialogRef.value.close('remove')` from a footer button's own handler). `useDialog`
  (`src/composables/useDialog.ts`, exported from the root) is the reusable modal lifecycle every
  later modal surface is built on: open/close synced to `open`, initial focus (the first meaningful
  control that is not `[data-part="close"]`, applied a tick after `showModal()`), focus return to
  the opener, `Esc` always closing (never `dismissable`-gated), and a backdrop click closing only
  when `dismissable` is `true`. `dialogStack.ts` (also exported) is the "never stack two modals"
  registry: a second `showModal()` while one is open is refused with a dev-only console warning and
  the refused dialog's own `v-model` is put back to `false`; it also owns the page-scroll lock
  (`<html>` gets `overflow: hidden` while any modal is open) and `TOAST_HOST_KEY` — a plain
  `Ref<HTMLDialogElement | null>`, **not** a Vue injection key despite matching this package's
  `*_KEY` naming convention (see its own doc comment: a `Toaster`, plan-3 Task 3, mounts as a
  sibling of whatever opens a `Dialog`, and `provide`/`inject` cannot connect siblings) — that
  Task 3's `Toaster` will read to render its live region inside the open dialog rather than being
  inert behind it. New `tailwind.css` utilities: `text-dialog-title`, `eldra-dialog-width(-sm)`,
  `eldra-dialog-max-height`, and the `eldra-dialog-in`/`-reduced` entrance keyframes (fade + 0.5rem
  rise + scale over `duration-slow` `ease-out`; reduced motion is a real 200ms linear fade, not the
  zeroed-duration token, the same exception `animate-eldra-pulse` makes for the Button spinner) —
  all registered in `src/utils/cx.ts`'s `cx()` merge groups. `README.md` gained the `Dialog`
  Customisation row, a `useDialog` Composables write-up and four Deviations entries (the close
  button's active state as a 2% scale rather than a 1px translate, the `close` event's reason for a
  plain external close, `TOAST_HOST_KEY`'s not-an-injection-key shape, and `defineExpose`d
  `close`/`isTop` instead of an `actionValue` prop); `docs/ui.md` gained an "Overlays" section.
- **`Tabs`, `Tab` and `TabPanel`** — task 7 of the "overlays, navigation and feedback"
  sub-project (design spec's "Tabs" section, APG tabs pattern with automatic activation by
  default). Two ways to build one: `items` (`{ value, title, content? }`) renders the whole thing
  from data; for panel content richer than plain text, place `<Tab>`s in the `tabs` slot and
  `<TabPanel>`s in the default slot instead. Both share one implementation — `items` renders as
  exactly that `Tab`/`TabPanel` pair internally — and one new `TABS_KEY` context
  (`src/components/tabs/context.ts`, exported from the root entry): each `Tab` registers itself in
  `onMounted`/unregisters in `onBeforeUnmount`, which is what gives `Tabs` its children's order
  (Vue mounts siblings in document order) with no prop telling it what that order is, needed both
  for the spec's "defaults to the first tab" rule and for cross-tab arrow-key moves.

  Roving tabindex: only the selected tab has `tabindex="0"`, the rest `-1`, set from selection and
  moved together with `aria-selected` on every change. `←`/`→` move focus one tab, wrapping at the
  ends; `Home`/`End` jump to the first/last. Under the default `activation="auto"` moving focus
  selects immediately; `"manual"` moves focus only, and `Enter`/`Space` select through the tab's
  own native `<button>` activation — no keydown handling for either key exists at all, since a
  second path risked firing selection twice. Each panel is `role="tabpanel"
aria-labelledby` its
  tab, `hidden` when inactive, and gets `tabindex="0"` only when it holds no focusable content of
  its own (the API contract's "panel focusability rule" — see the README's Deviations entry).

  `underline` (default) draws a per-tab indicator bar, and `pills` a per-tab filled background —
  the spec's "the indicator does not slide" means there is no shared, position-animated element to
  slide in the first place: each `Tab` owns its own indicator (or, for pills, its own fill), shown
  or hidden by a `duration-fast` colour transition alone. The tab list scrolls horizontally rather
  than wrapping, scrollbar hidden via the new `eldra-scrollbar-hide` `tailwind.css` utility (no
  stock Tailwind equivalent, registered in `src/utils/cx.ts`'s own merge group). `Tab`'s own type
  style reuses `VariantPicker`'s `text-variant-pill` (same numbers, same "no baked-in weight"
  reasoning) rather than a new utility; see the README's Deviations entry for that and for the
  spec's `label` property shipping as `ariaLabel` (package convention) and the lack of a
  `disabled` tab, which the spec's own "Tabs" section never mentions.

  Parts (`data-part`, and `classes` keys): `root`, `list`, `tab`, `indicator`, `panel` — the last
  three drawn by `Tab`/`TabPanel`, which `Tabs` forwards its own `classes.tab`/`.indicator`/
  `.panel` to in the `items` API, and which a standalone `<Tab>`/`<TabPanel>` takes directly in the
  slots API. Stories: `Underline`, `Pills`, `Manual`, `ManyTabs`, `LongContent`, `Narrow`,
  `ReducedMotion`, `ForcedColors`.
- **`Accordion` and `AccordionItem`** (design spec's "Accordion" section) — Task 6 of the
  "overlays, navigation and feedback" sub-project. Native `<details>`/`<summary>` disclosure
  rows: `Accordion` is a plain grouping wrapper (`multiple`, default `true`; `false` puts every
  child `AccordionItem` in the same native `name` group, generated when not given, so the browser
  closes the previously open sibling itself). `AccordionItem` takes `title`, an optional `help`
  line (part of the accessible name for free, since both are plain text inside the same
  `<summary>`), `modelValue` (two-way, mirroring the native `open` attribute — see the README's
  Deviations entry for why this is `modelValue` and not the spec's own `open`), `headingLevel`
  (`2`–`4`, no default — plain text unless the page outline needs a heading) and `href` (a link
  row: a plain `<a>` styled as the same trigger, no `<details>`, no chevron, no panel). The chevron
  is Tabler's `chevron-down` geometry, rotating 180° on open via a new self-conditioned
  `eldra-accordion-chevron` utility (`details[open] & { rotate: 180deg }`, reduced motion baked
  in); the panel fades in via `eldra-accordion-panel` (`@starting-style` plus
  `transition-behavior: allow-discrete` on `opacity`/`display`) rather than animating height — see
  the README's Deviations entry for why a grid-rows height animation was rejected. Same-`name`
  exclusivity is native in every current browser and feature-detected
  (`src/components/accordion/detailsExclusivity.ts`), with a JS fallback that only runs where the
  platform lacks it — which is also what the test suite (happy-dom) exercises, since that engine
  implements neither the grouping algorithm nor the `.name` property.
- **`Drawer` — Task 2 of the "overlays, navigation, feedback" sub-project, built on Task 1's
  `useDialog`.** A modal side sheet for long content (design spec's Drawer section): the cart,
  filters and quick view slide in from the right; the mobile menu from the left. Native `<dialog>`
  + `showModal()`, sharing `Dialog`'s one-modal-at-a-time `dialogStack` slot. Parts (`data-part`):
  `root`, `panel`, `header`, `title`, `count`, `close`, `body`, `footer`; slots `default`
  (scrolling body) and `footer` (fixed); props `modelValue` (two-way), `side` (`"right"` default /
  `"left"`), `title` (visible `<h2>`, `aria-labelledby`), `ariaLabel` (the accessible name with no
  visible heading — the menu drawer: `ariaLabel="Menu"` — the API contract's own `label` renamed to match
  this package's "accessible-name-only props are `ariaLabel`" convention), `count` (appends "(3)"
  in `muted` next to `title`), `width` (a CSS length feeding `--eldra-drawer-width`, default
  `28rem`, always capped at the viewport), `messages`, `classes`; emits `update:modelValue`,
  `cancel`, `close` (with how — the identical `"escape"`/`"backdrop"`/`"button"`/action-value shape
  `Dialog`'s own `close` uses). No `dismissable` prop: the spec gives a drawer's backdrop click no
  exception, unlike `Dialog`'s. Below a 48rem **viewport** (one of only two rules in the whole
  design spec measured on the viewport rather than a container — the other is form-field text) the
  drawer covers the full screen, via a plain `@media (width < 48rem)` query baked into the new
  `eldra-drawer-width` utility itself, never a `@container` query. The right side (cart, filters,
  quick view) focuses the close button on open by default, unless a control inside is marked
  `autofocus` — the opposite of `Dialog`'s own "never the close button while a better candidate
  exists" — computed as `Drawer`'s own `initialFocus` passed into the same `useDialog` call
  `Dialog` uses; the left side (the menu) gets no override, so `useDialog`'s existing default (the
  first focusable that is not `[data-part="close"]`) already gives "the first link in the menu" for
  free. A new `closeDrawer(name)` message (`en-US`/`is-IS`) gives the close button a name-specific
  accessible name ("Close cart", "Close menu") from whichever of `title`/`ariaLabel` names the
  drawer, falling back to the plain `close` message with neither. New `tailwind.css`: `text-drawer-
  title`, `eldra-drawer-width` (the width variable, viewport clamp and full-screen media query all
  in one utility), and the `eldra-drawer-in-right`/`-left` entrance keyframes (a `translateX` slide
  over `duration-slow` `ease-out`, applied to the root `<dialog>` the same way `Dialog`'s own
  `animate-eldra-dialog-in` is) — reduced motion reuses `Dialog`'s own `eldra-dialog-in-reduced`
  fade rather than a third keyframe, since both spec sections ask for the identical plain opacity
  fade. All new utilities registered in `src/utils/cx.ts`'s `cx()` merge groups. `README.md` gained
  the `Drawer` Customisation row, a `useDialog` Composables note, and Deviations entries (`label` →
  `ariaLabel`, the viewport-not-container full-screen rule, the width variable, the right-side
  close-button-first focus rule, no `dismissable` prop, the reused reduced-motion keyframe, the
  root-not-panel animation placement, the name-specific close message, and the `modelValue`/`close`
  event naming versus the spec's literal `open`/`openChange`/`afterLeave`); `docs/ui.md`'s
  "Overlays" section gained a `Drawer` bullet.
- **`Tooltip`** (design spec's "Tooltip" section, plan 3 task 4) — a short, non-modal text label
  that names an icon-only trigger on hover and keyboard focus, or adds a description to one that
  already has a visible label (`role="label"` / `role="description"`). Built directly on
  `useFloating` and `useOverlay` — never on `usePopover`, and never joining its "only one open at a
  time" registry, so showing a tooltip can never close somebody else's open `Select`. `placement`
  (`top`/`bottom`) and `align` (`start`/`center`/`end`) cover the spec's Variants table;
  `useFloating`'s `FloatingPlacement` gained `top-end`/`bottom-end` to express `align="end"`. The
  bubble is teleported like the popover panels (a new internal `useTeleportTarget`, shared with
  `usePopover`, which now reads from it too with no behaviour change) but stays mounted
  permanently and fades with a CSS transition, unlike a `usePopover` panel's mount-and-replay
  keyframe — a transition only plays on a change to an element already in the DOM. WCAG 1.4.13:
  dismissible (`Esc`, without moving focus), hoverable (a CSS bridge across the visual gap) and
  persistent (stays until hover and focus both end). The trigger's `aria-labelledby`/
  `aria-describedby` is wired onto the slotted element itself via `cloneVNode`, the one place in
  the package that reaches into a slot's own vnode. See the README's Deviations section for the
  full reasoning on each of these.
- **`Carousel` and `useCarousel`** — task 10 of the "overlays, navigation and feedback"
  sub-project (design spec's "Carousel" section). A native scroll-snap track with arrows, an
  optional counter and dots, and optional autoplay with a mandatory Pause/Play button (WCAG
  2.2.2): `ariaLabel` (required, the region's own accessible name), `perView` (a number or
  `{ base, md, lg }`, default `1.25`; `md`/`lg` are the package's own 48rem/64rem container-query
  breakpoints — the same ones `Container`'s gutter step reads), `controls` (`"header"` default or
  `"below"`), `dots`, `counter`, `autoplay` (ms; any non-zero value always renders Pause/Play).
  Arrows and dots never loop — they disable at the ends, and a focused arrow that becomes disabled
  moves focus to the other one; only autoplay wraps from the last slide back to the first.
  Autoplay pauses on hover, on focus and while the tab is hidden, and never starts at all under
  reduced motion. `useCarousel` (`src/components/carousel/useCarousel.ts`, exported from the root)
  is the whole behaviour with no rendering of its own — index tracking from real scroll geometry
  (with an index-based fallback where none exists), previous/next/`goTo`, edge detection, autoplay
  — reading the track's own DOM children directly rather than Vue's slot vnodes, and annotating
  each one in place (`data-part="slide"`, `role="group"`, `aria-roledescription="slide"`, an "n of
  total" `aria-label`, the `eldra-carousel-slide` sizing class) via a `MutationObserver`, so a
  consumer's own `<li>`/`<figure>`/component root becomes the slide with no wrapper added — the
  same file a future `Lightbox` (task 11) reuses unchanged for its own track. See the README's
  Deviations entries for the ways this simplifies the spec's own product-row/gallery split (one
  slide-labelling rule for both, one fixed track name, no separate "slideshow" suffix on
  Pause/Play, an unbolded counter).
- **`Lightbox`** — task 11 of the "overlays, navigation and feedback" sub-project (design spec's
  "Lightbox" section). A full-screen native `<dialog>` image viewer for product galleries, built on
  `useDialog` and `useCarousel` unchanged: `modelValue`/`index` (both two-way), `images` (`{ src,
  alt, caption?, width, height }[]`), `ariaLabel` (required), `thumbnails`. A counter, close button
  and previous/next arrows sit in a bar/stage around a one-image-per-view track; arrows never loop,
  and a focused arrow that becomes disabled moves focus to the other one, exactly like `Carousel`.
  Opens at `index` with no scroll animation, then scrolls smoothly on every later move unless
  reduced motion is on. Initial focus is the close button (the opposite of `Dialog`'s own rule);
  focus returns to the opener on close. `←`/`→` move the image from anywhere in the viewer, not
  only a focused track. There is no backdrop click and no `dismissable` prop — the viewer's own
  ground covers the backdrop entirely. `Image` (this task) gained a `fit?: 'cover' | 'contain'`
  prop for the Lightbox's own "never crop a full-resolution photo" rule; see the README's
  Deviations entries for that and the rest of this task's judgment calls (the always-full-screen
  reading of the spec's own viewport exception, the `<div>`-not-`<figure>` slide wrapper axe fix,
  and the `*Image` message vocabulary).
- **`Lightbox` fix: full-resolution images no longer fetch while the viewer is closed.** Every
  slide's `Image` was `priority` (eager) and unconditionally in the DOM, on the mistaken premise
  that a closed `<dialog>`'s own `display: none` blocks every fetch regardless of `loading` — true
  for `loading="lazy"`, **false for an eager `<img>`**, which starts fetching the moment it is
  connected to the DOM. A `Lightbox` mounted closed next to a product gallery downloaded every
  full-resolution photo immediately. `Image` is now `v-if="model"` inside each slide (the slide
  `<div>` wrapper itself stays mounted, since `useCarousel`'s own index/count maths reads its
  children directly and must not depend on `MutationObserver` timing across an open/close
  transition); every slide stays `priority` once it exists, since by definition that is only while
  the viewer is open. Also: the track's own `aria-label` is now the spec's literal "Images" (a
  dedicated `lightboxImages` message key), not `Carousel`'s own "Slides", which the original task
  reused by oversight. New tests cover the closed/open/reopened-closed image lifecycle and the
  track's own label; see the README's Deviations entries for the full reasoning.
- **Task 13 (starter, docs, closing) for the "display, commerce and layout" sub-project.** The
  starter (`examples/starter-nuxt`) drops its last duplicated primitives of package components:
  `UiBadge.vue`, `UiPrice.vue` and `UiRating.vue` (plus their stories and `__tests__`) are deleted,
  and every block/page that used them now imports `Badge`/`StockBadge`, `Price` and `Rating`
  straight from `@eldrajs/ui`, the same way blocks already import `Button`/`Input`/`Link`/`Icon`/
  `Image`. `UiImage.vue` stays (it carries Studio's own framing contract, not a duplicate — see
  the README's Deviations entry); `UiAccordion*`/`UiDialog`/`UiDrawer`/`UiTab*` stay (plan 3).
  `README.md`'s Customisation table now has a row for every one of this package's 38 components
  (`src/componentNames.ts`), guarded against drift by the new
  `src/__tests__/readmeCoverage.spec.ts`; the "sixth component" ordinal collision in this file
  (`Avatar`/`LogoItem`/`Skeleton`/`EmptyState` all separately claiming "sixth") is renumbered by
  actual landing order (`LogoItem` seventh, `Skeleton` eighth, `EmptyState`/`EditorPlaceholder`
  ninth); `README.md`'s Deviations section gained the `Container`/`Section` entries
  (`data-section-bg`, `SECTION_KEY`'s nesting warning) and the `EditorPlaceholder`-icon-via-`Icon`
  entry that earlier tasks recorded in their own reports but never actually added to the file.
  `ProductCard`'s title link now uses `outline-none`, matching `stretchedLink.ts`'s own
  `STRETCHED_LINK_OUTLINE` decision, instead of the `outline-hidden` it shipped with (a double-ring
  bug under forced colours that Task 12's own report flagged for a later task to fix, since
  `ProductCard` merged after `ContentCard`/`FeatureCard` despite landing as the earlier-numbered
  task). `docs/ui.md` gained a full one-line-per-component list; `docs/starter-kit.md` reflects the
  starter's primitive table after this move.
- **`ContentCard` and `FeatureCard`** — the editorial/journal card and the icon feature card
  (design spec's "Content card" and "Feature card" sections), both composing `Image`, `Skeleton`
  and a shared "whole card is one link" pattern. `ContentCard` renders optional media (`ratio`
  `3x2`/`4x3`/`16x9`, `radius-lg`), an eyebrow, a title (the stretched link), a clamped excerpt, a
  date + meta line (`date` formatted through the new `src/utils/date.ts#formatDate` as
  `<time datetime>`), and a `variant` (`plain`/`surface`/`outlined`) — `plain` with no `image`
  renders as `surface` automatically, `surface` shows an optional "Read the update"-style link cue
  pinned to the card's bottom, `outlined` pins a count meta ("24 products") there instead.
  `FeatureCard` renders an icon tile, title, body and, only when `href` makes it linked, a "Learn
  more" cue (new `learnMore` message key) — unlinked cards have no tab stop at all. Both take
  `headingLevel` (2–6, default `3`) and `as` (the same `Button`/`Link` contract: a string tag still
  takes `href`, a component takes it as `to`).

  Root `<article>`/`<div>`, the whole card a single tab stop with the standard focus ring around it
  at `radius-lg` corners — the shared pattern lives in
  `src/components/card/stretchedLink.ts` (`CARD_FOCUS_PROXY`, `STRETCHED_LINK`,
  `STRETCHED_LINK_OUTLINE`), the same `eldra-focus-proxy` shape `Checkbox`'s drawn box uses, applied
  here to a *visible* title `<a>` rather than a hidden input. New `text-content-card-title` and
  `text-content-card-excerpt` `tailwind.css` utilities (the latter shared by `FeatureCard`'s `body`,
  since both read the same 0.9375rem spec number).

  See `README.md`'s Deviations section for the shared stretched-link file (and the note for
  `ProductCard`, landing in the same wave, to reuse it), the `outline-none` vs. `outline-hidden`
  decision, and the `formatDate` locale behaviour.
- **`EmptyState` and `EditorPlaceholder`** — the ninth component of the "display, commerce and
  layout" sub-project (design spec's "Empty and error states" section). `EmptyState` is the shared
  "nothing here / no results / error" panel shown inside a block: an icon circle, a required
  `title`, optional `text` (max 36ch, `null` renders nothing), and an `actions` slot scoped with
  `{ retrying }` so a caller's own "Try again" `Button` can bind `:loading="retrying"` itself. With
  no `actions` slot, `variant="error"` alone renders a built-in "Try again" `Button` (new `tryAgain`
  message key) wired to `retrying` and emitting `retry` — `empty`/`noResults` have no generic
  action to fall back to, since the spec's own examples are all store-specific. `variant`
  (`empty`/`noResults`/`error`, default `empty`) sets the role — `status` for the first two,
  `alert` for `error` — and colours the icon circle `danger` for `error`, default icon or caller's
  own alike. With no `icon` prop a built-in Tabler-geometry icon is drawn per variant (inbox,
  magnifying glass, warning triangle) at the spec's 1.75rem / 1.5 stroke, the same "copy the path
  data, no runtime `@tabler/icons-vue` dependency" approach `StockBadge`'s icons already use.
  `plain` drops the boundary and background for a state already inside a drawer, list or card;
  `headingLevel` (2–6, default `3`) picks the title's heading element. New `text-empty-state-title`
  `tailwind.css` utility.

  `EditorPlaceholder` is the Studio page-builder's own hint for an unfilled block field — an
  optional icon, a required `label` (the action, e.g. "Add products"), and optional `help`
  guidance — never rendered on the live storefront and, per the spec's own accessibility note,
  carrying no ARIA role. `inline` shrinks the padding from 2rem to 1rem for a hint inside a compact
  inline field (an empty heading). New `eldra-editor-placeholder-border` `tailwind.css` utility
  (1.5px dashed boundary, distinct from `EmptyState`'s own 1px one).

  See `README.md`'s Deviations section for the default-icon-per-variant choice, the
  `empty`/`noResults`-have-no-built-in-action decision, and the new `tryAgain` message key.
- **`Container` and `Section`** — the layout primitives every block is built from (design spec's
  "Container and section" section). `Section` sets the background (`none`/`surface`/
  `surface-strong`/`primary`/`accent`) and the vertical `spacing` (`none`/`sm`/`md`/`lg`, from the
  new `--eldra-section-*` tokens split into separate `pt-*`/`pb-*` utilities); `Container` sets the
  max content width (`narrow`/`content`/`wide`/`full`, the existing `--eldra-container-*` scale)
  and the side gutters (`--eldra-gutter-mobile/-tablet/-desktop`, breakpointed on the **block**
  width via the `@tablet`/`@content` container queries already declared for `Button`, not the
  viewport). `Section` renders `<section aria-labelledby>` when given `labelledBy`, `<section
  aria-label>` when given only `label`, or a plain `<div>` with neither — `as` overrides the tag
  outright, independent of the aria attributes, for a `<header>`/`<footer>` landmark that needs no
  name of its own. A `primary`/`accent` `Section` marks itself `class="group/section"
  data-section="primary|accent"`, the same mechanism `Button`, `Link`, `Price` and `Rating` already
  read for their own colour inversion (task 6 is the first to render it); every background,
  including `none`, is also marked with the new `data-section-bg`, which a new unlayered rule in
  `tailwind.css` reads to drop a `Section`'s own top padding when the **previous** sibling `Section`
  shares its background (spec Do/Don't: "alternate none and surface between neighbouring blocks
  instead of adding divider lines") — unlayered CSS always wins the cascade over the layered
  `pt-*` utility it overrides, regardless of specificity, so `Section`'s own `spacing` stays an
  ordinary, always-overridable class. `Section` is `@container`, which is what every block's own
  breakpoints (and `Container`'s gutters) measure — the anatomy's "block root" — and it provides
  the new `SECTION_KEY` for its own subtree, so a `Section` mounted inside another warns in
  development against the spec's "sections are never nested inside another section". The starter
  (`examples/starter-nuxt`) moves onto both in the same change: every block replaces its copied
  `UiContainer`/`UiSection` primitives with these, `app/assets/main.css` no longer declares its own
  container/gutter rules or `--spacing-section`/`-lg` (`Container`/`Section` own that now), and the
  regenerated block previews are the visible result.
- **`Chip` and `ChipGroup`** — an operator addition beyond design spec 1 (the private component
  library's `FilterChip`, for a store migrating onto this package): a removable tag or a
  selectable filter chip, never both at once on the same element (see `README.md`'s Additions
  entry for why). `size` `sm`/`md`, `removable` (a `"Remove <label>"` button, `Backspace`/`Delete`
  on a focused root or that button), `selectable`/`selected` (a real `aria-pressed` `<button>`,
  filled `primary` when selected), an optional leading `icon` or `avatar`, `disabled`. `ChipGroup`
  (`modelValue: string[]`, `label`, `disabled`) is a `role="group"` slot wrapper, like
  `ButtonGroup`, that derives a member chip's selected state and toggle from context rather than
  props. New `CHIP_GROUP_KEY`/`ChipGroupContext` exported from the root entry for a consumer
  building a chip-like control of its own.
- **`Avatar` and `AvatarGroup`** — the sixth component of the "display, commerce and layout"
  sub-project (design spec's Avatar section). `Avatar` is the people/maker identity atom: a round
  `sm`/`md`/`lg`/`xl` (2rem/2.5rem/3.5rem/6rem) circle that falls back image → initials → the
  generic user icon. `src` accepts an `ImageMedia` (`Image`'s own type) or a bare URL string, and
  falls back automatically on a failed `<img>` load, not only a missing `src`. Initials are the
  first letter of the given and family name, uppercase (`src/utils/avatar.ts#initialsFromName`;
  a single-word name takes its own first two letters instead of a lone one). `decorative`
  (default `true`) hides the avatar from assistive technology, for the common case where the name
  is printed right next to it (a review byline); `false` renders a standalone avatar instead,
  `role="img"` with `aria-label` set to `name`, and a dev-only console warning fires if that name
  is missing (WCAG 1.1.1/4.1.2). New `text-avatar-initials-{sm,md,lg,xl}` and
  `eldra-avatar-icon-{sm,md,lg,xl}` `tailwind.css` utilities.

  `AvatarGroup` stacks up to three avatars plus a "+N" counter (never more than four circles in
  total — `max` is clamped to 0–3 regardless of what is passed), each avatar `decorative` and
  overlapping the last by 25% of its diameter with a 2px `background` ring. The whole group is one
  `role="group"` named by a single accessible sentence — `aria-labelledby` pointing at a visually
  hidden `srText` part — built by the new `avatarGroup(label, names, more)` message:
  `"Makers: Ingrid, Tomas, Maya and 4 more"`, joined by the new
  `src/utils/listFormat.ts#formatConjunctionList` (`Intl.ListFormat` per locale, with its English
  Oxford comma stripped to match the spec's own example, and a hand-written fallback for a runtime
  with no `Intl.ListFormat` at all). See `README.md`'s Deviations section for the `max` clamp, the
  fixed `sm` group size (the API contract's own `AvatarGroupProps` type has no `size` prop) and the
  Oxford-comma decision.
- **`LogoItem`** — the seventh component of the "display, commerce and layout" sub-project (design
  spec's Logo item section). One logo in a stockist/press logo cloud: `name` (used as the logo
  image's `alt`, never "logo", and as the wordmark text), an optional `logo` (`ImageMedia | null`;
  no logo renders the wordmark fallback, never an empty cell), and an optional `href` that renders
  the cell as a link (`as` follows `Link`'s own contract — a string tag still takes `href`, a
  component takes it as `to`). The rendered element is always a real `<li>`, since `<ul role="list">`
  only reads as a list once its children are real `<li>`s; unlinked, the `<li>` is the cell itself,
  linked, the `<a>`/`as` becomes the cell (padding, 4rem min-height, the `eldra-focus` ring at
  `radius-md`) and the outer `<li>` is bare — see the README's Deviations entry for why `root`
  moves rather than staying on one fixed tag. The logo image is greyscale + 110% contrast at 75%
  opacity, contained within 2.5rem × 9rem (new `--eldra-logo-image-max-height`/`-max-width`
  variables), rising to 100% opacity on hover only when linked; the wordmark is `muted` turning
  `text` on hover, in a new `text-logo-wordmark` type style. A linked item's accessible name gets
  the new `stockistSite` message (" (stockist site)") appended automatically when `href` looks
  external (an absolute URL) — `LogoItem` has no `external` prop like `Link`'s, so this is judged
  from the href itself — and `linkContext` overrides the judgement either way, rendered verbatim.
- **`Skeleton`** — the eighth component of the "display, commerce and layout" sub-project (design
  spec's Skeleton section). A neutral, shimmering loading placeholder: `variant` picks the shape —
  `text` (default; `lines` rows, each a percentage width cycling 85/70/55/35% deterministically by
  index, or the row's own `100%` for a single line), `title` (one fixed 60%-wide bar), `circle`
  (`size`, default `2.5rem`, width = height, fully round), `media` (`ratio`, default `4x5`, the
  same presets `Image`'s `src/utils/ratio.ts` uses), `btn` (the shared `control-height`, matching a
  resting `Button`). Every shape is the `eldra-skeleton` utility (`tailwind.css`) — the shimmer
  `Price`'s own loading state already draws — which was already reduced-motion aware (no change
  needed there). `width` sizes the root itself instead of letting it fill its container: the root
  is `block`/`w-full` by default (never `inline-*`) so the default percentage-wide `text`/`title`
  shapes resolve against something even inside an ordinary block layout; `width` is the escape
  hatch for a shrink-to-fit ancestor (`inline-flex`/`inline-block`), where a percentage width would
  otherwise collapse to nothing exactly like the trap `Price`'s own loading state once had — every shape then
  renders at the root's own (now definite) full width instead of its default fraction of it. The
  root is `aria-hidden="true"`; there is no live region — a loading region's own `aria-busy`/hidden
  text is the caller's responsibility, not this primitive's. `Price` and `Image` keep their own
  inline loading skeletons unchanged (follow-up: point them at `Skeleton` itself in a later pass).
- **`ProductCard`** — the first composed component of the "display, commerce and layout"
  sub-project (design spec's Product card section): the product tile used in every grid, carousel
  and search result, assembling `Image`, `Price`, `Rating`, `Badge`, `StockBadge`, `Button` and
  `Skeleton` — all already shipped — rather than duplicating any of them. `product` is one object
  (`ProductCardProduct`: `title`, `url`, `vendor`, `featuredImage`, `price`, `rating`, `colours`,
  `badge`, `stock`, `available`); `showVendor`/`showRating`/`showSwatches`/`quickAdd` toggle the
  optional rows, `ratio` picks the media's aspect (`4x5`/`1x1`/`3x4`, default `4x5`), `headingLevel`
  sets the title's heading level (default `3`), `loading` swaps the whole card for a skeleton, and
  `currency`/`locale` pass straight through to `Price`. The whole card is one stretched link (a
  card-covering `::after` on the title's `<a>`, anchored to the card root so it is not clipped to
  the title's own box) with the design spec's proxy focus ring (`eldra-focus-proxy`) drawn on the
  card itself, `radius-lg` cornered; quick add sits above that overlay (`relative z-10`) so
  clicking it never navigates, and is named "Quick add" plus the full product title via the new
  `quickAdd(title)` function message, applied as the button's `aria-label`. Sold out
  (`available: false`) dims the media to 60% opacity, shows an outline "Sold out" `Badge` in the
  media-corner badge stack (never alongside a sale/new badge — a third badge is never rendered),
  and replaces quick add with a disabled "Sold out" button. The sale badge's rounded percentage
  ("−20%") derives from `price.compareAt`/`price.amount`, independently of the caller's own
  `badge` field. Colour dots show up to three plus a "+N" overflow, `aria-hidden`, summarised by a
  new hidden `swatchesAvailable(n)` message ("Available in N colours"). An addition beyond the
  spec's own 8-part anatomy: when `product.stock` is set (and the product is not sold out), a
  `StockBadge` status line renders above quick add — see the README's Deviations section for why,
  and for the corner "Sold out" badge being a plain `Badge` rather than `StockBadge` despite the
  API contract's own framing. New messages: `quickAdd`, `quickAddLabel`, `newBadge`,
  `loadingProduct`, `swatchesAvailable`, in both `en-US`/`is-IS`.
- **`Image`** — the fifth component of the "display, commerce and layout" sub-project (design
  spec's Image section). The responsive media frame every card and block builds on: a fixed aspect
  preset (`auto`, `1x1`, `4x3`, `3x2`, `16x9`, `3x4`, `4x5`, default `4x3`) sets the frame's
  `aspect-ratio` (`src/utils/ratio.ts`) — `auto` uses `media.width`/`height`'s own ratio when both
  are given, or 4:3 when there is no `media` at all, so the frame always reserves its space and
  never shifts the layout while an image loads. `focal` (0–100 percent on each axis, default
  centred) sets `object-position`; once `zoom` (1–2) is above 1 the media also scales around a
  `transform-origin` clamped into the safe band for that zoom, so a focal point near an edge never
  pulls the image away from the frame's own edge and exposes it (never stretched, never
  letterboxed). With no `media`, the live site shows a hatched `surface` placeholder (new
  `eldra-image-placeholder-hatch` `tailwind.css` utility) with a photo icon and "No image",
  `role="img"`/`aria-label="No image available"` unless `decorative` is set; a dev-only console
  warning fires whenever `media` is set but neither `alt` nor `decorative` says anything about it
  (WCAG 1.1.1). `caption` renders a `<figcaption>` and makes the root a `<figure>`. `rounded`
  (`none`/`lg`/`xl`) maps to `radius-lg`/`radius-xl` on the frame. `priority` is for the first hero
  image only (`loading="eager"`, `fetchpriority="high"`); every other image defaults to
  `loading="lazy"`, `decoding="async"`. `loading` renders a skeleton (`eldra-skeleton`) at the
  frame's own ratio instead of `media`/the placeholder. `media.type: 'video'` renders a `<video>`
  with native controls instead of an `<img>`, never autoplaying. `Image` sets `inheritAttrs: false`
  and forwards every attribute except `class`/`style` (which go to the root) onto the `<img>`/
  `<video>` element, so a consumer's `data-testid`, `width`/`height` or a framing helper's
  `data-*` markers land on the media element they describe. New `noImage`/`noImageAvailable`
  messages. The starter's `UiImage` (`examples/starter-nuxt/app/components/ui/UiImage.vue`) is now
  a thin wrapper over `Image` rather than its own hand-rolled `<img>` — see `README.md`'s
  Deviations section for the framing-contract decision and why it is a wrapper, not a replacement.
  Follow-up: `UiImage` gained `rounded`/`fill`/`fit`/`classes`, mapped onto
  `Image`'s `rounded` prop and `classes.frame`/`classes.media`, so every block that needs a
  radius (`hero`, `gallery`, `feature-grid`, `testimonials`, `image`), a background fill
  (`hero`'s `image-background` variant) or an uncropped view (the gallery lightbox) still gets
  one now that a caller's plain `class`/`style` land on `Image`'s root rather than the `<img>`
  itself — see `README.md`'s Deviations section.
  Second follow-up: the navigation block's logo (not a CMS-framed image — no
  `framing`, no `entryId`/`fieldPath`) no longer goes through `UiImage` at all, since its bare
  `class="h-8 w-auto"` had the same class-lands-on-the-root problem the first pass fixed everywhere else;
  it is a plain `<img>` now. `fit="contain"` also shrink-wraps the frame (`classes.frame` gains
  `w-auto max-w-full`) and constrains the media on both axes (`classes.media` becomes
  `object-contain h-auto w-auto max-w-full max-h-[inherit]`) instead of only changing
  `object-fit`, so a portrait image in the gallery lightbox scales down to fit a height cap like
  `max-h-[85vh]` instead of being clipped by the frame's `overflow-hidden` — see `README.md`'s
  Deviations section.
- **`Button` never grows past the shared control height** (operator addition, 2026-09-25: "make
  all scales match so sm button = sm input, base button = base input, large input = large
  button"). The design spec grows an `md` `primary` button to a 2.75rem touch target below a
  48rem container; every other sized control already shared `control-h-sm`/`control-h`/
  `control-h-lg` with `Input`, so that one growth was the reason a primary button next to an `md`
  input rendered taller. `Button` now stays on the shared control-height scale at every variant
  and size, in every container (README Deviations). `--eldra-target-touch` and the `target-touch`
  utility are unchanged.
- **Every enabled button shows `cursor: pointer`** (operator report, 2026-09-25), overriding
  Tailwind v4 preflight's `button { cursor: default }`: every live `Button` variant, the
  `Input`/`SearchBar`/`UnitInput`/`CurrencyInput` clear buttons, a live `QuantityStepper` +/-
  button, a live `Select`/`MultiSelect` trigger, clear button and `MultiSelect` tag remove button,
  and `Switch`. A disabled or loading control keeps its own cursor (`cursor-not-allowed`,
  `cursor-progress`); `Select`/`MultiSelect`'s read-only trigger keeps `cursor-default`; the
  `UnitInput` drag handle keeps `cursor-ns-resize`. `Link` needed no change.
- **`UnitInput`/`CurrencyInput` tighten trailing action pairs** (operator report, 2026-09-25). With
  the clear button and the drag handle both showing, each action is now `1.5rem` wide with no gap
  between them (still the WCAG 2.5.8 24px minimum) instead of two `2rem` squares a full `gap-1`
  apart — the row previously read as `$1,234,567.89   ×   ↕`, far wider than any other icon pair in
  the library. A single trailing action (`Input`, `SearchBar`, or `UnitInput`/`CurrencyInput` with
  only the clear button or only the drag handle) is unchanged.
- **`Rating`** — the fourth component of the "display, commerce and layout" sub-project (design
  spec's Rating section). A read-only five-star rating in half steps: `value` (0–5) rounds to the
  nearest 0.5, rendering full, half (a clipped filled star over an outline star) and empty stars —
  always `text` colour, never yellow or brand colour, with a `border-strong` outline on the empty
  ones so they still meet 1.4.11 on any ground. One accessible sentence
  (`messages.rating(value, count)`, "Rated 4.5 out of 5, 128 reviews") carries the rating for
  assistive technology on `role="img"`/`aria-label`; the stars, value and count underneath are all
  `aria-hidden`, so `showValue`/`showCount` are purely visual — even the stars-only variant keeps
  the full accessible name. `count = 0` renders "No reviews yet" (`messages.noReviews`) instead of
  a value or count, with an optional `emptyAction` slot below it, never a fabricated "0.0". `href`
  (ignored while `count` is `0`) turns the whole rating into one link to the reviews — a single tab
  stop, never one per star — whose visible count switches to a pluralised "128 reviews"
  (`messages.reviewCount`), underlined and thickening on hover; the focus ring is drawn on the root
  via the same proxy-focus technique `Checkbox`/`VariantPicker` use, so it wraps the whole rating
  rather than just the link text, and the root keeps a 1.5rem minimum height (2.5.8). Two sizes,
  `md`/`lg`, changing only the star size — value/count text stays 0.875rem at both. New
  `eldra-rating-half` `tailwind.css` utility (the half star's `clip-path` overlay) and
  `src/utils/rating.ts` (`roundRatingToHalf`/`ratingStarStates`), exported nowhere but used by the
  component and unit-tested on their own.
- **`Price`** — the third component of the "display, commerce and layout" sub-project (design
  spec's Price section). Formats `amount` (minor units) with `Intl.NumberFormat`, so `4800` reads
  `$48.00` in `en-US`/`USD` and `6990` reads `6.990 kr.` in `is-IS`/`ISK` (no minor units, "."
  thousands grouping) — never a hand-concatenated currency symbol. Sale turns on automatically only
  when `compareAt` is greater than `amount`: the current price turns `accent`, the compare-at
  renders as a real `<s>`, `muted` and struck through, and both are preceded by a visually hidden
  "Sale price"/"Regular price" label (`messages.salePrice`/`regularPrice`, or `labels.sale`/
  `regular` per instance) so a screen reader reads "Sale price $38.40 Regular price $48.00" even
  though many screen readers do not announce strike-through on their own. `from` shows a "From"
  label (`messages.from`/`labels.from`); `unitPrice` renders a second, full-width line ("$5.10 /
  100 g", `messages.perUnit`); three sizes, only `sm`/`lg` of which set an explicit size — `md`'s
  current price inherits the surrounding text, and `compareAt`/`from`/`unit` scale at `0.9em` of
  whichever size the root ends up at; `loading` replaces the whole price with one shimmering text
  skeleton. New `provideEldraUiCurrency`/`useEldraUiCurrency`/`CURRENCY_KEY`
  (`src/composables/useLocale.ts`), `LOCALE_KEY`'s sibling for the store currency `Price` formats
  with by default (`USD`), and a new `eldra-skeleton` shimmer utility (`tailwind.css`) that the
  `Skeleton` primitive (a later task) reuses for every shape. Every part also carries the
  `group-data-[section=…]/section:` colour-switching classes `Button` and `Link` already use, so a
  `Price` outside a card already reads correctly once `Section` (a later task) lands, without a
  change here.
- **`Badge` and `StockBadge`** — the first two components of the "display, commerce and layout"
  sub-project (design spec's Badge section). `Badge` is a static, non-interactive `<span>` (or
  `as`) for product flags, categories, materials and order states: six tones, `outline` and `pill`
  shapes, a `variant` of `sale`/`new` that overrides `tone`, an optional decorative leading icon
  (a dev warning when a `success`/`warning`/`danger` badge has none), and a visually hidden
  `hiddenSuffix` that completes a symbol ("−20%" reads "−20% off"). `StockBadge` is the section's
  inline stock status line — icon plus words, no fill — for the four `StockLevel`s (`in`, `low`,
  `out`, `preorder`), each with a fixed colour, a built-in icon and a default message
  (`messages.stockIn`/`stockLow(n)`/`stockOut`/`stockPreorder(date?)`), overridable per instance
  with `message`.
- **`Select`, `MultiSelect` and `SearchBar` panels are teleported and positioned against the
  viewport.** They were rendered inside the control, positioned `absolute`ly with `z-popover`, so
  any ancestor with `overflow: hidden` clipped them and any later stacking context (a sticky header
  with a `z-index`, a card with `isolate`) painted over them however high that `z-index` was. The
  panel now goes through a `<Teleport>` to `document.body` — or into the open native `<dialog>` the
  control sits in, since that renders in the browser's top layer and `body` would be behind it —
  with floating-ui's `fixed` strategy; `autoUpdate` keeps it on the trigger through every scroll.
  Nothing about opening, closing, the keyboard, `matchWidth`, flipping or the entrance changed, and
  a server render still emits no panel at all. Three consequences worth knowing, all in the
  README's new **Layering** section: a descendant CSS selector rooted **above** the control no
  longer reaches the panel (`data-part` and the `classes` prop still do, and so does
  `#<control-id>-panel`); `--eldra-*` overrides must be set on `:root` rather than on a wrapper
  `<div>`, because the panel no longer inherits from one; and the panel is no longer in document
  order after its trigger, so the `Tab` walk into it is restored by `usePopover`'s new
  `tabRedirect` rather than by the browser (see below). New `teleport` prop on all three controls —
  `true` (default), a CSS selector string, or `false` for the old in-place rendering.
- **The `SearchBar`'s results panel is now exactly as wide as its field.** It always looked that
  way, but only because its containing block happened to stop it: it is a shrink-to-fit box with a
  `min-width` from the field and no `max-width`, and the teleport would have let it grow to the
  window. `useFloating`'s `matchWidth` takes `'exact'` for that — a floor *and* a ceiling — which
  is what the spec's "Matches the field's width" asks for. `Select`'s panel keeps the floor only,
  and can now really grow to its own `min(22rem, 90vw)` the way its spec describes; in place it
  could never exceed its trigger.
- **`Tab` still walks into a teleported panel that has tab stops.** Sequential focus follows the
  DOM, and the panel has left it — so `usePopover`'s new `tabRedirect` puts back exactly two steps:
  `Tab` on the **last** tab stop the control still holds (its trigger, or the clear button beside
  it, or anything else carrying `data-eldra-overlay-owner`) moves focus to the panel's first
  focusable, and `Shift+Tab` on that first focusable moves it back there. Everything between stays
  the browser's own order, including the steps inside the control. `Tab` on the panel's **last**
  focusable is left alone, so focus leaves for the page and the popup closes behind it — an exit in
  both directions, which is what keeps this a redirect and not a keyboard trap (WCAG 2.1.2). A
  non-searchable `MultiSelect` therefore still walks trigger → clear button → footer Clear → Done
  exactly as the spec's Keyboard table describes; searchable controls, which already move focus
  into the panel on open, are untouched.
- **A `<dialog>` teleport target is now chosen by `:modal`, not just by `open`.** Only a dialog
  opened with `showModal()` is in the top layer, and a non-modal `<dialog open>` can sit inside a
  modal one; the nearest ancestor that claims the top layer wins. Where no ancestor claims it — or
  the engine does not implement `:modal` — the nearest open dialog is still used, which is the
  cheaper mistake of the two.
- **`useOverlay` returns `isInside(node)`**, the same question its closing rules ask: trigger,
  content, or anything under a `data-eldra-overlay-owner` matching the content's id. Its
  `focusables()` now takes an optional root (and includes that root when it is itself a tab stop),
  so one answer to "what is a tab stop" serves both halves of a teleported overlay.
- **`usePopover` gained `teleport`, and `useFloating` gained `strategy`.** `usePopover` returns
  `teleportTo` and `teleportDisabled` for a `<Teleport>` around your own panel, resolving the
  enclosing open `<dialog>` for you and staying disabled until mount so the pair is SSR-safe.
  `useFloating`'s `strategy` is `'absolute'` by default, so nothing changes for an existing caller.
- **`parseLocaleNumber` reads a trailing decimal separator as the whole number.** `"12."` is `12`,
  and so is `"12,"` under `is-IS`; a lone `-`, `.` or `,` is still `null`. A numeric field whose
  fraction digits were deleted before the field was left used to commit an empty value.
- **The numeric typing filter refuses the locale group separator on whole-number fields.** `1,5`
  typed into a `QuantityStepper` under `en-US` used to leave the field showing what an Icelandic
  customer reads as "one point five" while committing fifteen. It now shows an
  **ungrouped** editing string while focused (`1,000` becomes `1000` and back on blur), which is
  what makes refusing the character cost nothing. `filterNumericBeforeInput` still accepts it on a
  decimal field, so pasting `1,234.50` still means 1234.5.
- **A disabled `Button` with a component `as` no longer navigates.** A router link navigates from
  its own click listener rather than from the default action, so `preventDefault()` arrived after
  the route had already changed. While disabled the element falls back to the plain `<a href>` for
  the same destination — same `aria-disabled`, same `tabindex="-1"`, same `href` — and routes again
  as soon as it is enabled.
- **`Select` and `MultiSelect` triggers show the focus ring while their popover is open.** A
  trigger opened with the pointer is focused but not `:focus-visible`, so the ring stayed hidden
  under an open panel. New `eldra-focus-open` utility, keyed to the trigger's own `aria-expanded`;
  it is a modifier of `eldra-focus` and registered in `cx`'s merge config with a group of its own.
- **`joinIds` deduplicates per id rather than per argument**, so composing `'a b'` with `'b c'`
  gives `'a b c'` instead of announcing `b` twice.
- `dist/style.css` no longer ships a rule for the press class the scale replaced. Tailwind's source
  scan reads this package's `README.md` and `CHANGELOG.md` as well as `src/`, and all three named
  that class while explaining the change — which emitted real CSS for a class on no element.

- **New components: `UnitInput` and `CurrencyInput`**, replacing the `NumberInput` that appeared
  earlier in this same unreleased window and **never shipped**. They are one-to-one ports of the
  two fields Eldra's private component library ships, so a store that knows those fields knows
  these: the value is formatted in the field **while it is typed into** (`$1,234.5`, `1.234 kr.`,
  `1,234 km`) rather than on blur, with the caret mapped through each reformat by numeric content,
  `ArrowUp`/`ArrowDown` stepping by `step`, arrow/backspace/delete rules that step over separators
  and never eat the symbol, `,` and `.` both inserting the locale's own decimal, undo/redo, an
  optional pointer-only drag handle (`enableDragAdjust`), a clear button, and an emptied field that
  stays empty until you leave it and then falls back to `min`. They draw `Input`'s box, sizes,
  focus ring and error boundary; `name` posts the **raw** number through a hidden input. Exported
  from the root with `UnitInputProps`/`UnitInputPart` and `CurrencyInputProps`/`CurrencyInputPart`.
  **Anyone who took `NumberInput` from a pre-release build**: `UnitInput` replaces it —
  `format="currency"` becomes `CurrencyInput` (or `isCurrency`), `format="unit"` is `UnitInput`'s
  default shape, `precision` is `maxFraction`, and there is no plain `decimal` format: a field with
  no unit and no currency is not one of these two.
- **New `./vee-validate` components: `FieldUnitInput` and `FieldCurrencyInput`**, both binding
  `number | null`. `FieldNumberInput` is gone with the component it wrapped.
- **New: `provideEldraUiLocale()` / `useEldraUiLocale()` / `LOCALE_KEY`** — the number locale as a
  provide/inject pair, the same shape as the messages one and a separate key on purpose. It is the
  default for `UnitInput`, `CurrencyInput` and `QuantityStepper`; each component's own `locale`
  prop still wins, and with nothing provided every field formats in `en-US` as before.
- **Typing into `QuantityStepper` is filtered.** The field is `type="text"`
  (a native number input cannot hold a locale-grouped value), so it did not have the browser's own
  numeric filtering: you could type letters into a quantity and only the blur corrected it. A
  `beforeinput` filter now cancels a non-numeric insertion, lets deletions/undo/redo through, and
  **sanitises a paste instead of refusing it** — pasting `12ab3` inserts `123`. The helper is
  exported as `filterNumericBeforeInput` for a consumer building a numeric control of their own.
  `UnitInput` and `CurrencyInput` deliberately do **not** use it: a non-numeric keystroke lands
  there and the reformat strips it, which is the private components' own behaviour.
- **The tick in a `Checkbox` and in a multi-select option is a real tick.** Both were drawn to the
  spec's literal 2 : 1 ink box and read as a shallow V; both are now Tabler's `check` geometry
  (≈3 : 2) scaled to fit the same box with the same 2px stroke, centred. The indeterminate dash is
  unchanged. A consumer who styled `[data-part="check"] path` by its `d` attribute should stop.
- **A pressed `Button` scales to 98% instead of moving down 1px.** The `active:` one-pixel
  downward translate utility is gone from every variant, replaced by `active:scale-[0.98]`; `link`
  keeps no press movement, and a disabled or loading button has none either. Under
  `prefers-reduced-motion: reduce` the button does not scale at all. `eldra-focus`'s transition
  list gained `scale` at `--eldra-duration-fast`, beside `translate`. A consumer whose own CSS
  targeted the old press class should target `active:scale-[0.98]`.
- **One popover entrance for `Select`, `MultiSelect` and `SearchBar`:** a fade plus a uniform scale
  from 98% over `--eldra-duration-base`, growing from the corner the panel is anchored by. The
  slide is gone, and with it `--eldra-popover-slide` — `usePopover`'s `panelStyle` no longer writes
  it, and the `eldra-popover-in` keyframes no longer read it. `--eldra-popover-origin` now carries
  a two-value `transform-origin` (`top left` / `bottom left`) rather than `top` / `bottom`. The
  `SearchBar`'s results panel had no entrance at all before this and now plays the same one.
- **`Input`, `SearchBar` and `UnitInput` share one field class recipe** (`src/components/input/classes.ts`).
  `SearchBar`'s field was a hand-copied duplicate that had drifted: it had lost the
  `--eldra-input-radius` variable and the `max-md:` mobile type-size override, so it rounded and
  resized differently from every `Input` beside it. No API change; the search field simply behaves
  like the other fields now.
- **`src/utils/number-format.ts` gains `localeSeparators`, `currencyFractionDigits`, and
  `currencyDisplay`/`unitDisplay` on `NumberFormatOptions`** — all additive, all exported from the
  root.

- **`peerDependencies.vue` is now `^3.5.0`** (was `^3.4.0`). Every control's ids come from Vue's
  `useId()`, added in 3.5 — on 3.4 the install succeeded and the first control to mount threw
  `useId is not a function`. No code change; the declared range now matches what the package does.
- **`@vueuse/core` is no longer a dependency.** It was never imported: floating positioning is
  `@floating-ui/vue` directly and the overlay/model composables are this package's own. Runtime
  dependencies are now `@floating-ui/vue` and `tailwind-merge`.
- **`Button` gains `as`** (design spec "Customisation layers" §5), with `Link`'s contract exactly:
  with `href` set, a component `as` receives the destination as `to` (`NuxtLink`, `RouterLink`) and
  a string `as` is used as the tag and still receives `href`; with no `href` it is ignored and the
  component is a `<button>`. So a same-site call to action routes instead of reloading the document.
  Icon-only, loading, `aria-pressed` and the disabled-link semantics are unchanged.
- **`Icon` and `VisuallyHidden` now render `data-part="root"`**, like every other component — a
  consumer's `[data-part="root"]` selector or E2E locator no longer misses exactly these two.
- **`describedBy` composes everywhere instead of replacing.** On `Input`, `Textarea`, `Checkbox`,
  `Select` and `MultiSelect`, a `describedBy` prop used to *replace* the field wrapper's error and
  help ids, so `<FieldWrapper error="…"><Input described-by="x"/></FieldWrapper>` silently stopped
  describing the error. Every control now merges the same way — its own ids first, then the field
  context's — deduplicated, and the attribute is omitted rather than empty. The helper the
  components use, `joinIds`, is exported from the root for a consumer composing their own control.
- **`FieldContext` gains `labelId`**, the id of the wrapper's `<label>` (or a group's `<legend>`).
  `Select` and `MultiSelect` read it for `aria-labelledby` instead of rebuilding `` `${id}-label` ``
  by string convention. A consumer typing against `FieldContext` must add the field.
- **`@eldrajs/ui/resolver` also exports `componentNames` and the `ComponentName` type**, so a
  consumer registering every component globally, or typing their own wrapper map, has the list.
- **`@eldrajs/ui/vee-validate` also exports `FIELD_ONLY`**, the props a `Field*` keeps for itself
  and must not forward — the other half of what `useFieldControl` is exported for.
- A stylesheet fix with no visual change: `eldra-field-invalid`'s corner radius is lifted into an
  `--eldra-field-invalid-radius` custom property instead of a three-deep `var()` fallback written
  inline in its `calc()`. The computed value is identical; it stops PostCSS printing a
  "Parse error … unexpected RPAREN" warning in every consumer's build log.

- `@eldrajs/ui/vee-validate` follow-ups:
  - `FieldBinding` gains **`path`**, defaulting to `name`. A `VariantPicker`'s `name` is its
    *visible* option name as well as the radios' shared native name, so one prop was serving as both
    the legend and the key in `values` — `<FieldVariantPicker name="Size" path="size" />` now keeps
    the legend and puts the value where it belongs. Every other control is unaffected: a
    `RadioGroup`'s and `CheckboxGroup`'s `name` is only the native group name (their question is
    `legend`), and an `Input`'s is the native name outright. `path` is never forwarded to the
    control, and `apiErrors`, `initialValues`, `validationSchema` and the `errors` slot prop are all
    keyed by it.
  - `FormLayout` gains **`focusOnInvalid`** (default `true`). The `./vee-validate` `Form` sets it to
    `false`, because it validates asynchronously and so owns the focus move itself — otherwise a
    submit the layout refuses moved focus twice. The `invalid` event and the refusal are unchanged.
  - A **`group` `FieldWrapper`'s `<fieldset>` now carries `tabindex="-1"`**, so an error summary
    link to a group (whose id is the fieldset's — a group has no single control) actually moves
    focus rather than only scrolling. It stays out of the tab order, and programmatic focus still
    prefers the first real control inside it.
  - `FieldSearchBar` no longer forwards `name`: a `SearchBar` has no such prop and its native field
    is always `q`.
  - Documented precisely: how long an `apiErrors` entry survives a change to a *different* field
    (before submit, or with per-field rules, it stays; after a submit with a form-level
    `validationSchema`, vee-validate's `validated-only` revalidation replaces it), that a `Form`
    never posts without scripting (`handleSubmit` prevents the default — use `FormLayout` directly
    for that), and that fields are revalidated while submitting, unlike the spec's Submitting state.

- `@eldrajs/ui/vee-validate` — the optional adapter entry: `Form`, eleven `Field*` components
  (`FieldInput`, `FieldTextarea`, `FieldCheckbox`, `FieldCheckboxGroup`, `FieldRadioGroup`,
  `FieldSwitch`, `FieldSelect`, `FieldMultiSelect`, `FieldQuantityStepper`, `FieldVariantPicker`,
  `FieldSearchBar`), `API_ERRORS_KEY` and the `useFieldControl` composable they are built on.
  `vee-validate ^4.12` stays an **optional** peer: `src/vee-validate/**` is the only place in the
  package that imports it, and `src/__tests__/veeValidateIsolation.spec.ts` proves the root entry
  loads with it mocked to throw *and* that neither `dist/index.js` nor any chunk it imports carries
  a `vee-validate` specifier.

  Each `Field*` calls `useField(name, rules, { label })` and binds the value to the agnostic
  component's `modelValue`, `handleBlur` to its blur (`focusout` for the three fieldset controls,
  because native `blur` does not bubble), and the message to `invalid` / `error` — but only once the
  field has been touched or the form submitted, which is the design spec's "validate on submit, then
  on blur" rule applied to the *display* rather than to when validation runs. Every other prop, slot
  and attribute is forwarded; `modelValue`, `invalid` and `error` are `Omit`ted from each
  `Field*Props` type, so passing one is a compile error rather than a prop that does nothing.

  `Form` wraps `useForm` and renders `FormLayout` with all of its props passed through. It emits
  `submit(values, ctx)` through `handleSubmit` (never with values that failed validation) and
  `invalid(errors)` otherwise, takes `submitting` from `isSubmitting`, moves focus to the first
  invalid field once validation comes back, and draws the spec's error-summary alert after a failed
  submit — a link per error, pointing at the control's own id, replaceable through the
  `errorSummary` slot. `apiErrors` attaches a server's field errors with `setErrors` and each one is
  dropped the moment its own field changes. `successMessage` fills `FormLayout`'s polite status
  region after a submit passes validation.

  Because `FieldWrapper` is validation-agnostic and cannot read a vee-validate field, the wrapper
  gets its message from `Form`'s default slot instead: `<template #default="{ errors }">` with
  `:error="errors.<name>"`. `errors` carries only what should currently show, on the same gate the
  controls use. Documented in `README.md` and demonstrated in the `Forms/Form` stories
  (`Newsletter`, `Contact`, `ApiErrors`).
- New message `formErrors(n)` in both catalogues ("There are 2 problems with this form" /
  "Það eru 2 villur í þessu eyðublaði"), the error summary's own line.
- `FormLayout`'s focus-the-first-invalid-field logic moved to
  `src/components/form-layout/focusInvalid.ts` so the `./vee-validate` `Form` reuses it rather than
  keeping a second copy that could drift. No behaviour change.

- `@eldrajs/ui/resolver` — `EldraUiResolver({ prefix = 'Eldra' })`, a plain
  `unplugin-vue-components` resolver (`{ type: 'component', resolve(name) }`) resolving
  `<prefix><Name>` for every component the root entry exports (default prefix `Eldra`; never `Ui`).
  Backed by a hand-maintained `src/componentNames.ts`, guarded against drift from `src/index.ts` by
  a test that imports the real entry and compares its component keys.
- `README.md` reorganised into the design spec's section list (Install, Styles, Fonts,
  Customisation, Messages, Composables, Resolver, the forthcoming `./vee-validate` entry,
  Accessibility and testing, Deviations) and its Deviations list completed with every recorded
  departure from the spec for `Button`, `Link`, `Input`, `Textarea`, `VariantPicker` and `SearchBar`
  that had not made it there yet (the `Textarea` live-region entry was written against a threshold
  the component no longer uses and has been corrected, not merely added). Composables gained
  `usePopover`, the composable `Select`, `MultiSelect` and `SearchBar` actually build their popup on
  — previously undocumented even though it is exported from the root. `docs/ui.md` added to the
  kit's docs.
- Public-repo hygiene: the private Eldra library's package specifier, which had leaked into
  `README.md` and `src/resolver.ts`'s own JSDoc, is gone from both; a new
  `src/__tests__/publicRepoHygiene.spec.ts` scans every source file plus `README.md`/`CHANGELOG.md`
  for the private npm scope and a couple of representative internal-only hostnames so it cannot
  recur unnoticed.
- `SearchBar` — the storefront search field with a live, grouped results panel: a real
  `<form role="search" method="get" :action>` with the field named `q`, so `Enter` with no active
  row reaches the Search page with or without scripting (`submit` fires with the query first and
  prevents nothing). The field is a `role="combobox"` (`aria-expanded`, `aria-controls`,
  `aria-autocomplete="list"`, `aria-activedescendant`, `autocomplete="off"`) and the results panel
  is a **non-modal popup**, never a dialog: it is positioned with `useFloating` against the field
  (matching its width), closed by `useOverlay`, and focus never leaves the caret — rows are reached
  through `aria-activedescendant` and a pointer press inside the panel does not blur the field.
  Four views, exactly one at a time: `idle` (recent rows, a row that empties them, then popular
  chips), `results` (Products max 4, Collections max 3, Journal and help max 3 — articles then
  pages — then "See all N results"), `none` (the query by name, one line of advice and the popular
  chips as suggestions) and `loading`, which appears only once a request has been in flight for
  300ms so a fast response never flickers the panel. Matches are marked with weight and an
  underline (a `<mark>` with no background), ignoring case and accents; the active row is marked by
  a fill, an arrow and `aria-activedescendant`, never colour alone. `/` anywhere on the page focuses
  the field (never while someone is typing elsewhere), `ArrowDown`/`ArrowUp` walk every row across
  groups without wrapping, `Enter` follows the active row (or fills the field from a recent row or
  chip, or submits), `Escape` clears the active row, then the query, then closes, and `Tab` closes
  and moves on — options are never in the tab order. Only one search bar on a page answers `/`: the
  first one mounted with `shortcut` on owns it and hands it to the next when it unmounts. A visually
  hidden polite live region announces "4 results for “mer”", or "No results for “teapot”", 400ms
  after typing stops. Recent searches live in `localStorage["eldra-ui:recent-searches"]` when
  `recent` is not given: read on mount and **written when a search actually happens** — the form is
  submitted, or a row is followed — most recent first, deduplicated without regard to case, capped
  at 5, with every storage call wrapped so a browser that refuses simply keeps no history. "Clear
  recent searches" empties them and emits `clearRecent`. A query with no `results` yet shows no
  panel at all (and, after 300ms, the loading view): the "no results" view is an answer from the
  shop, not the absence of one. `size` is `"md"` or `"lg"`, `pill` rounds the
  field fully, `autofocus` is for the Search page, `resultTypes` picks the groups, `showRecent`
  turns the history off, and `classes`/`messages`/the `item` and `empty` slots are the styling and
  content hooks. New type utilities `text-search-meta`, `text-search-title` and `text-search-kbd`,
  and a new `eldra-search-panel-height` (`min(32rem, 70vh)`, on Tailwind's `max-h` merge group).
- New composable `usePopover` (exported from the package root): the open/closed life of a non-modal
  popup anchored to a control — the "only one open at a time" registry, `useOverlay`'s closing
  rules, `useFloating`'s position plus the two entrance variables the keyframes read, the open →
  activate → `afterOpen` sequence, and the label-forwarded-click latch. `Select`, `MultiSelect` and
  `SearchBar` all open their panel with it; it replaced ~160 lines that were line-identical between
  the first two, and neither their tests nor their screenshot baselines moved.
- New messages `noResultsFor(query)`, `searchSuggestions`, `searchProducts`, `searchCollections`,
  `searchJournal` and `searchAdvice`. `clearRecent` is now the spec's own "Clear recent searches"
  (it was "Clear recent"), and `resultsCount` and `viewAllResults` both take an optional second
  argument: `resultsCount(4, 'mer')` is "4 results for “mer”" and `viewAllResults(12, 'mer')` is
  "See all 12 results for “mer”", while the one-argument call is unchanged apart from
  `viewAllResults`' verb ("See all N results", was "View all N results" — `is-IS` already said
  "Sjá allar").

- `VariantPicker` — a native radio group in a `<fieldset>` for a product option (size, colour):
  pills (default) or swatches. `modelValue` is two-way, defaulting to the first available option;
  `name` is used unmodified as the shared native radio `name` and in the legend ("Size: M"). Every
  radio shares one `name`, so arrow keys move and select natively — no key handling of any kind
  lives in the component. `options[].available: false` marks a sold-out option or combination: it
  stays selectable (never `disabled`), draws a struck-through pill or swatch, and adds ", sold out"
  to its accessible name (`messages.soldOut`) and to the legend when it is the selected value.
  Swatches carry the one per-item colour the spec allows (`options[].swatch`) as an inline style;
  the disc's edge is a real `border-strong` boundary (not a shadow), so pale colours stay visible
  at a 3:1 boundary in forced-colours mode, and the colour name is `sr-only` text inside the label,
  never colour alone. The sold-out diagonal line — on both pills and swatches — is an inline SVG
  `<line stroke="currentColor">` rather than a `background`/`box-shadow` trick: the pill's own line
  needs `vector-effect="non-scaling-stroke"` to stay a constant 1px regardless of the pill's
  label-dependent width, and forced-colours mode drops `background-color`/`box-shadow` outright, so
  only a real stroke survives there for either shape. New type utilities `text-variant-legend`/
  `text-variant-pill` (size and line only, so the two weights each needs are the stock
  `font-normal`/`-medium`/`-semibold` utilities, not baked into the shorthand); new border-width
  utilities `eldra-variant-pill-border`/`eldra-variant-swatch-ring`/`eldra-variant-swatch-edge`;
  new inset-line utility `eldra-variant-pill-selected-line` for the sold-out-and-selected pill's
  2px boundary, the same technique `eldra-radio-card-selected` uses.
- `QuantityStepper` — a decrease/input/increase group for a basket quantity, never reaching 0.
  `modelValue` is two-way (default `min`); `min`/`max` default `1`/`99`; `size` is `"md"` or
  `"sm"`; `itemName` is appended to both button names ("Increase, Stoneware mug") for use in a
  list of several lines; `error` renders the same error row a `FieldWrapper` draws, linked by
  `aria-describedby`; `locale` (default `"en-US"`) drives display formatting and parsing of a
  typed value. Pressing a button, or `ArrowUp`/`ArrowDown` in the field, steps by 1 and clamps to
  `[min, max]`, firing `change` once — never per keystroke. A typed value is rounded to a whole
  number and clamped on blur or `Enter`; a non-number becomes `min`; "0" and values past `max` are
  silently corrected rather than shown as an error. The relevant button is `aria-disabled="true"`
  at a limit (not `disabled`), so it stays focusable. A polite, visually-hidden live region
  announces the settled value once per commit. The field is `type="text"` with
  `inputmode="numeric"` and `role="spinbutton"` (`aria-valuenow`/`-valuemin`/`-valuemax`) rather
  than the design spec's literal `<input type="number">` — see the component's own doc comment:
  a native number input cannot hold a locale-grouped typed value (`is-IS`'s `"1.234"`).
- New utility `src/utils/number-format.ts`: `createNumberFormat`/`formatNumber` wrap
  `Intl.NumberFormat` for a decimal, currency or unit value, and `parseLocaleNumber` turns text a
  person typed in their own locale back into a `number`, deriving the group and decimal separators
  from `Intl.NumberFormat(locale).formatToParts()` rather than assuming an arrangement (so
  `is-IS`'s `"1.234,56"` and `en-US`'s `"1,234.56"` both parse to `1234.56`).
- New message `quantityUpdated(n)`, and new type utilities `text-stepper-value`/
  `text-stepper-value-sm` (the stepper value's 0.9375rem/0.875rem, weight 600, tabular type).
- `Switch` now merges a `FieldWrapper`'s `help` text into its `aria-describedby`, alongside its own
  `description` when it has one (own id first), instead of only ever describing itself.
- `MultiSelect` — the custom multiple select: the same trigger, popover, listbox, search field,
  groups, rich options, keyboard and "only one open at a time" rule as `Select`, with a checkbox on
  every row (`aria-multiselectable="true"`, `aria-selected` per row), a trigger summary of up to
  `maxSummary` labels followed by a "+N" pill, a removable tag list under the control
  (`showTags: false` turns it off) and a panel footer holding a polite live count, Clear and Done.
  `modelValue` is a `string[]`; `change`, `clear`, `open`, `close` and `search` are emitted, and a
  hidden native `<select multiple name>` underneath stays in sync both ways and fires a bubbling
  `change`, so forms post every selected value. Toggling never closes the popover: `Enter` (and
  `Space` without a search field) toggles, `Alt+ArrowUp` toggles and closes, `Tab` walks into the
  footer with the popover still open, `Backspace` in an empty search field takes the last tag off,
  and `Backspace`/`Delete` on the closed trigger clear everything. A `disabled` or `readonly`
  control keeps its tags readable and drops their remove buttons, as it already drops the clear
  button. Slots: `option` (`{ option, selected, active }`), `value` (`{ options }`), `tag`
  (`{ option }`) and `empty`.
- `Select`'s panel is now the same component `MultiSelect` opens. The search field, the listbox, the
  groups, the option rows, the empty state, the press guard that keeps a click inside the panel from
  blurring the focused element, and the active row's scroll-into-view live in one place; the two
  controls differ only in what choosing a row does. Nothing about `Select` changed — every part,
  class and screenshot baseline is identical.
- New messages `selected`, `selectedCount(n)`, `noneSelected` and `done`, and the default
  `multiSelectPlaceholder` is now the spec's `"Any"` (`is-IS`: `"Allt"`) rather than
  `"Select options"`.
- New utilities `text-select-pill` (the "+N" pill's 0.75rem/600 tabular type) and
  `eldra-select-check-radius` (an option checkbox's 0.25rem corner), with the variables
  `--eldra-select-pill-line` and `--eldra-select-check-radius`.
- `Select` — the custom single select: a `<button role="combobox">` trigger over a non-modal
  popover, never the platform's native select UI, with a hidden native `<select name>` (and
  `<optgroup>`s) underneath that stays in sync and fires a bubbling `change`, so forms post the
  value and existing listeners keep working. `modelValue` is two-way; `change`, `clear`, `open`,
  `close` and `search` are emitted. `options` take a `group`, `hint`, `meta` (+ `metaTone`
  `warning`/`danger`), `swatch`, `icon` and `disabled`, and the chosen option's swatch or icon
  shows in the trigger. `searchable` turns itself on past 10 options and puts a search field
  (`role="combobox"`, `aria-autocomplete="list"`, inset focus ring) at the top of the panel;
  filtering ignores case and diacritics, bolds and underlines the matched run, hides groups with no
  matches and shows "No matches for “…”" as real text. `clearable` adds a clear button beside the
  chevron (`Backspace`/`Delete` clear too), `placeholder`, `leadingIcon`, `invalid`, `describedBy`,
  `required`, `disabled`, `readonly`, `size` (`sm`/`md`/`lg`, the same box as `Input`) and
  `placement` (`auto` flips above when there is no room; `above` always opens above) round it out.
  Slots: `option` (`{ option, selected, active }`), `value` (`{ option }`) and `empty`. The whole of
  the design spec's two keyboard tables is implemented, including `PageUp`/`PageDown` by ten,
  `Alt+ArrowUp`, `Escape` clearing the query before it closes, `Tab` closing without trapping
  focus, and type-ahead with a 0.6s buffer. Opening one select closes any other open one.
- `useListbox` — the listbox keyboard and active row, exported from the package root: `Select` and
  the coming `MultiSelect` share it, and so can a control of your own. It owns no DOM; `activeId`
  is what you bind to `aria-activedescendant`, and choosing, clearing and querying are callbacks.
  `normalizeText` is exported with it, for case- and diacritic-insensitive matching.
- New message `noMatchesFor(query)` ("No matches for “…”"), used by `Select`'s empty state when a
  search query is showing; `noResults` is still used when there is none.
- New CSS variables: `--eldra-select-panel-max-height` (`20rem`), `--eldra-select-panel-max-width`
  (`22rem`, clamped to `90vw`), `--eldra-z-popover` (`30`, above the sticky header),
  `--eldra-select-group-tracking`, `--eldra-select-option-line`, `--eldra-select-swatch-edge` and
  `--eldra-select-match-weight`/`-underline`/`-underline-offset`. New utilities
  `eldra-focus-inset-always` (the inset ring on any focus, for a select's search field) and
  `animate-eldra-popover-in` (the popover's entrance, instant under reduced motion; its direction
  comes from `--eldra-popover-origin`/`--eldra-popover-slide` so a panel that flips does not replay
  it), and `eldra-select-option-active`/`-selected`, which give the active and the selected row a
  real boundary under forced colours, where a fill and a weight difference both disappear.
- **Breaking-ish:** the default `selectPlaceholder` message is now `"Select"` (`is-IS`: `"Velja"`),
  the design spec's own default, rather than `"Select an option"`.

- `useOverlay` and `useFloating` — the two composables every **non-modal** popup in this package is
  built from (Select, Multi-select, the Search bar's results panel), exported from the package root
  so a consumer can build one of their own. Neither traps focus: the design spec reserves
  `<dialog>` and focus traps for modal surfaces and says these popups are not dialogs, so `Tab`
  always moves on and focus landing outside is what closes the popup.
  `useOverlay({ open, trigger, content, setOpen, closeOnOutsideClick?, closeOnEscape?,
  returnFocus? })` returns `{ close, focusFirst, focusables }` and listens on `document` only while
  `open` is `true` — a captured `pointerdown` outside the trigger, the content, or any element
  under `data-eldra-overlay-owner="<the content's id>"` (so a teleported panel still counts as
  inside); a bubbling `focusout` whose new owner is outside; and a bubbling `Escape`, which it both
  `preventDefault()`s and stops, so a popup inside a native `<dialog>` does not close the dialog
  behind it. `returnFocus` (default on) puts focus back on the trigger on `Escape` and when focus
  went nowhere, and never pulls it off the element a pointer press just moved it to. Every listener
  comes off when the overlay closes or the scope is disposed.
  `useFloating(reference, floating, { placement?, offset?, matchWidth?, flip? })` wraps
  `@floating-ui/vue` (`autoUpdate`, `offset`, `flip`, `shift`, `size`) and returns
  `{ styles, placement, update }`. `placement` takes the design spec's own words — `auto` (below,
  flipping above when it does not fit) and `above` (always above, never flips) — as well as the
  four concrete `bottom`/`bottom-start`/`top`/`top-start` values, and `flip` overrides either
  default. `styles` is a plain `:style` object (`position`, `top`, `left`, plus `minWidth` under
  `matchWidth`) rather than a transform, leaving `transform` free for the popover's own open
  animation. `matchWidth` is a floor, not a fixed width — the spec's popover is "min width =
  trigger, grows to fit its content up to min(22rem, 90vw)", and that clamp is the panel's own
  `max-width`.

- `Switch` — an on/off control for a setting that takes effect immediately, `<button type="button"
  role="switch" aria-checked>` with the visible label as its own content (so the accessible name
  matches the screen) and no key handling of its own: `Space`/`Enter` toggle for free from a real,
  native button. `modelValue` is two-way and `change` fires with the new boolean; `size` is `md`
  (2.75 × 1.5rem track) or `sm` (2.25 × 1.25rem, filter bars); `description` adds a second `muted`
  line, linked by `aria-describedby` and kept `aria-hidden` so it never joins the accessible name;
  a hidden `<input type="checkbox">` mirrors `modelValue` and carries `name` for a plain form
  submit, disabled exactly when the switch is. On/off is shown by the thumb's position and a check
  icon as well as colour, never colour alone; the thumb slides and the track fills over
  `duration-fast`, both owning their own transition since neither carries the focus ring (the
  button does, at the spec's `radius-sm` corner). Per-part `classes` for `root`, `track`, `thumb`,
  `label` and `description`. Inside a plain (non-group) `FieldWrapper`, a `Switch` drops its own
  `label` part and takes the wrapper's id, the same shape `Checkbox`'s `labelsControl` uses — not
  part of the design spec, which never discusses a Switch inside a field wrapper, but named
  explicitly by the task. CSS variables: `--eldra-switch-radius` (default `radius-full`),
  `--eldra-switch-track-border-width` (default `1.5px`) and `--eldra-switch-thumb-offset` (default
  `0.1875rem`, the thumb's rest inset from the track's start edge).
- `@eldrajs/ui/tailwind.css` gains `eldra-switch-track-border`, `eldra-switch-thumb-offset`,
  `text-switch-label` and `text-switch-description` (the Switch's own border-width, thumb-inset and
  type-style utilities, none of them a spacing-scale multiple or an existing type token).
- `RadioGroup` — a native radio group in a `<fieldset>` with a `<legend>`, one shared `name`
  (generated when you give none) and no key handling of its own: arrow keys, wrapping, skipping
  disabled options, and the group's single tab stop are all native `<input type="radio">`
  behaviour. `modelValue` is the two-way selected value and `change` fires with it; `options` is
  `{ value, label, hint?, meta?, disabled? }[]`, and `label`/`hint`/`meta` are also scoped slots.
  `layout` is `vertical` (default), `row` (wraps, for short labels) or `cards` — the whole option
  becomes a bordered card with `meta` pushed to the end in tabular numerals, selection shown by a
  filled radio, a `surface` fill and a 2px `primary` border (never colour alone). `size` (`md`/`lg`)
  changes the radio in plain layouts only; a card's radio is always `md`. `required` is native, on
  every radio. `error` sets `aria-invalid="true"` on **every radio** (unlike `CheckboxGroup`'s,
  which stays on the fieldset) and links the message by `aria-describedby`, drawn by the same row
  `FieldWrapper` and `CheckboxGroup` use. The focus ring is drawn on the radio in every layout,
  including cards, through the same `eldra-focus-proxy` utility `Checkbox` uses. Per-part `classes`
  for `root`, `legend`, `options`, `option`, `radio`, `label`, `hint`, `meta`, `error` and
  `errorIcon`. CSS variables: `--eldra-radio-card-border-width` (default `1px`),
  `--eldra-radio-card-radius` (default `radius-md`); the radio circle itself reuses
  `--eldra-checkbox-border-width`/`-invalid`, since the spec gives it the same numbers.
- `Checkbox` inside a `FieldWrapper` — a plain wrapper already renders a `<label for>` naming the
  box, so the box no longer renders a second `<label>` of its own (its root becomes a `<span>`);
  one control, one label. The control is now positioned over the drawn box rather than `sr-only`
  inside it, so the box stays clickable with no label of its own to click through. The spec's
  single-consent shape — the sentence beside the box — is `<FieldWrapper group>`. `FieldContext`
  gains `labelsControl`, which also stops `Checkbox`, `Input` and `Textarea` adopting the context
  `id` inside a `group`, where that id belongs to the `<fieldset>` itself.
- `Checkbox` — an invalid box that is checked or indeterminate keeps its `primary` fill and its
  mark; the error is the 2px `danger` boundary alone. A `background` fill under a
  `primary-contrast` mark drew the tick in the page's own colour.
- `Checkbox` — the tick and the dash are drawn at the sizes the spec gives them (tick 0.625 ×
  0.3125rem, dash 0.625rem wide, both 2px).
- `CheckboxGroup` — `classes` gains an `errorIcon` key, and the error row is now the same
  component a `FieldWrapper` draws.

- `Checkbox` — a native `<input type="checkbox">`, visually hidden inside its own `<label>` so the
  whole row (box, label, hint) is the click target and is at least 1.5rem tall, drawn as a box with
  a tick or a dash. `modelValue` is two-way and `change` fires with the new boolean; `indeterminate`
  sets the native property (re-applied after every toggle, because activating a checkbox clears it
  in the browser) and `aria-checked="mixed"` beside it, with `controls` naming the children an
  indeterminate parent stands for. `size` is `md` (1.125rem box, nudged onto the first text line) or
  `lg` (1.5rem, top-aligned); `hint` adds a `muted` second line under the label; `value`/`name` are
  the native form values; `invalid`, `required`, `describedBy` and `id` fall back to the
  `FieldWrapper`'s context exactly as `Input`'s do. Because the input is hidden, the standard focus
  ring is drawn on the **box** through the new `eldra-focus-proxy` utility — the focus-ring
  foundation's "Proxy focus" rule. Per-part `classes` for `root`, `box`, `check`, `label` and
  `hint`. CSS variables: `--eldra-checkbox-radius` (default `radius-sm`),
  `--eldra-checkbox-border-width` (`1.5px`) and `--eldra-checkbox-border-width-invalid` (`2px`).
- `CheckboxGroup` — a real `<fieldset>` with a `<legend>`, so the question is read with every
  option. `modelValue` is the two-way array of checked values (and `change` fires with the new
  array, never the same instance twice), `options` is `{ value, label, hint?, disabled? }[]`,
  `layout` is `vertical` (0.5rem gaps) or `row` (0.5rem × 1.5rem, wrapping, for short labels like
  sizes), and `name` is the one form field name they share. `error` renders the message with its
  `alert-circle` icon and links it to the **fieldset** with `aria-describedby`, marking that
  `aria-invalid="true"` while the individual options stay valid. It needs no `FieldWrapper` around
  it, and must not be put inside one with `group` set — that would nest a second `<fieldset>` and
  legend around the first. Per-part `classes` for `root`, `legend`, `options` and `error`.
- `Input`, `Textarea` — the error boundary now follows the field's own radius (`--eldra-input-radius`
  / `--eldra-textarea-radius`, through the new `--eldra-field-radius`) rather than always
  `radius-md`, and `--eldra-field-border-width` now drives the control's real border as well as the
  inset line that completes it, so the two can no longer come apart. The danger boundary is also
  dropped on a **disabled** field (`aria-invalid` stays: still invalid, just not correctable here)
  and kept on a **read-only** one, on the root and the control alike.
- `defaultCharacterMeaning` is exported as `Readonly<Record<string, RegExp>>`. Documented: a mask
  format with no placeholder slots in it (`'--'`) formats and strips every value to `''`, and a
  masked field loses the caret to the end of the value after an edit in the middle of it.

- `FieldWrapper` — the wrapper every form control sits in: the visible `label` with its `required`
  asterisk (`aria-hidden`, with the control's native `required` doing the announcing) or
  `(optional)` mark, the control, the `error` with its `alert-circle` icon, and a foot row carrying
  `help` at the start and a `counter` (`{ max, value }`, `danger` weight 600 once over the limit) at
  the end. It provides `FIELD_KEY`, so a bare `<Input />` or `<Textarea />` inside it needs no `id`,
  no `aria-describedby`, no `aria-invalid` and no `required` of its own — `describedBy` is the error
  id **first**, then help, then the counter, and only ids that actually render. The error is a plain `<p>` linked by
  id, never a live region: announcing a failed submit belongs to the form. `full` spans both columns
  of a two-column `FormLayout`, and `group` renders the whole wrapper as a `<fieldset>` with the
  label as its `<legend>` — the spec's shape for a set of checkboxes or radios that answer one
  question, with the help and error linked to the fieldset itself — the `<legend>` is the
  fieldset's first child, which is what names it, and the fieldset carries the field's id so a
  failed submit can name the group. Slots: `default` (the control),
  `label`, `help`, `error` — a slot is content, so a `#error` slot makes the field invalid exactly
  as the prop does, and one toggled on or off is followed. Per-part `classes` for `root`, `label`,
  `legend`, `requiredMark`, `optionalText`, `control`, `error`, `errorIcon`, `foot`, `help` and
  `counter`.
- `FormLayout` — a real `<form novalidate>` that arranges fields in a single column, a responsive
  two-column grid or an inline row, and closes with an actions row. `heading` names it through
  `aria-labelledby` (`headingLevel`, 2–4, picks the element; "h4" in the spec is the type style, not
  the level), `ariaLabel` names one with no visible heading; `action` and `method` keep it posting
  without scripting. On submit the form asks the DOM which fields are invalid
  (`[aria-invalid="true"]`, which every control in this package sets from its field's `error`): if
  any are, the submit is stopped, focus moves to the first one and **`invalid`** fires with their
  ids; otherwise **`submit`** fires with `{ event, data }` — the native event, undefaulted so the
  form still posts, and the form's own `FormData`, read with the event's `submitter` so a named
  submit button contributes its own name/value pair (how a form tells "Save draft" from "Publish"). The `errorSummary` slot draws the spec's alert
  box above the fields (`surface` fill, 1px `danger` border, `danger` icon) around your list of
  links to the failed fields, and `statusMessage` feeds a permanent, visually hidden polite
  `role="status"` region so a success is announced without moving focus. The two-column pairs appear
  from a **36rem container** (not a viewport width), so a form in a narrow page-builder column
  behaves like a form on a phone; below it everything stacks and the actions go full width with the
  primary first, without moving in the DOM, and a leading back link pushes itself to the start of a
  wide row without a class from the caller. `submitting` provides `FORM_SUBMITTING_KEY`, which makes
  the `type="submit"` Button loading and every other action disabled while the fields stay editable.
  The form is a `@container`, which is what lets the md primary Button inside it grow to the 2.75rem
  touch target on a narrow *form*. Slots: `default` (fields), `errorSummary` and `actions`; per-part
  `classes` for `root`, `heading`, `errorSummary`, `fields`, `actions` and `status`.
- `FORM_LAYOUT_KEY` is exported alongside `FORM_SUBMITTING_KEY` and `FIELD_KEY`, so a consumer
  composing its own field or form wrapper can join the same wiring.
- The `optional` message is now `"optional"` (`"valfrjálst"`), lower case: the `FieldWrapper`
  renders it in parentheses as the spec's `(optional)` mark.
- `@eldrajs/ui/tailwind.css` gains `text-field-note` (the 0.8125rem / 1.45 line a field's help and
  error text share, with no `font-weight` of its own) and the `--container-two-col` breakpoint
  (36rem), which is the form layout's two-column edge — `@two-col:` and `@max-two-col:`.
- **`Button`**: the 2.75rem touch-target growth below a 48rem container is now the **primary**
  action's alone, per the spec's "Controls keep their height on mobile. Only primary action buttons
  grow to `target-touch`." A secondary, outline, ghost or danger `md` button keeps the 2.5rem
  control height it shares with the inputs beside it, so a mixed actions row no longer has two
  button heights in it on a narrow container.

- `Textarea` — multi-line text entry that grows with its content from `minHeight` (`5rem` by
  default) up to 16rem, then scrolls: `field-sizing: content` where the runtime supports it, with a
  measured `rows` fallback (re-measured against `scrollHeight`/`clientHeight` on mount, on every
  `input`, and on a programmatic `v-model` change alike) where it does not. `counter` shows
  `"n / maxLength"` in the foot row once `maxLength` is also set — `muted` under the limit, `danger`
  weight 600 once the value runs over it (typing past this *soft* limit is still allowed);
  `hardLimit` also sets the native `maxlength`, so typing stops there instead. The counter itself
  carries no `role` or `aria-live`; a separate visually hidden, always-rendered `role="status"`
  `aria-live="polite"` region announces once on crossing 80% of the limit ("20 characters left")
  and once on passing it ("Over the limit by 3"), clearing itself on leaving a zone so re-crossing
  it announces again — never on every keystroke. `input` fires alongside `update:modelValue` on
  every keystroke; `change` fires the committed value. `invalid`, `describedBy` (the counter wires
  its own id in automatically), `required`, `readonly` and `disabled` share `Input`'s states and its
  field-context wiring through `FIELD_KEY`; the per-part `classes` prop covers `root`, `control`,
  `foot` and `counter`. `--eldra-textarea-radius`, `--eldra-textarea-min-height` and
  `--eldra-counter-line-height` restyle it without touching a class.
- Messages — `overLimit` (a `Textarea`'s over-the-limit announcement: en-US "Over the limit by 3",
  is-IS "Yfir hámarkinu um 3").
- `@eldrajs/ui/tailwind.css` gains `text-counter` (a field's character-counter type style: the
  caption token's size on a `1.5` line, with no `font-weight` of its own so the over-limit state's
  `font-semibold` is a plain, reliably-ordered stock utility rather than fighting a shorthand `font`
  declaration).

- First release: a public, MIT-licensed Vue 3 core component library for Eldra storefronts, built
  to the Eldra starter design spec and WCAG 2.2 AA. Peers on `vue` ^3.4; `vee-validate` ^4 is an
  optional peer used only by the `@eldrajs/ui/vee-validate` entry.
- `@eldrajs/ui/tokens.css` declares the design system as `--eldra-*` custom properties on `:root`:
  17 colour roles, 12 type styles, the spacing, radius, shadow, layout, duration, easing and layer
  scales. A `@media (prefers-reduced-motion: reduce)` block zeroes every duration. Setting these
  variables is how a store restyles the components — no value in the package is a literal.
- `@eldrajs/ui/tailwind.css` is the Tailwind v4 theme over those variables, for consumers who run
  Tailwind themselves: import it after `@import 'tailwindcss'`. It maps the `color`, `font`,
  `spacing`, `radius`, `shadow`, `ease` and `container` namespaces onto the tokens (resetting the
  stock palettes it replaces) and adds the `text-*` type-style utilities, `control-h{,-sm,-lg}`,
  `target-min`, `target-touch`, `duration-{fast,base,slow}`, `z-{sticky,drawer,dialog,toast}` and
  the one focus ring: `eldra-focus`, `eldra-focus-always` and `eldra-focus-inset`, each with a
  `forced-colors` fallback.
- `@eldrajs/ui/style.css` is the same theme compiled with the components' utilities, for consumers
  without Tailwind.
- `Icon` — renders a Tabler (or any) icon component at the spec's four sizes (1, 1.25, 1.5 and
  2rem) with stroke 1.75, in the current text colour. Decorative (`aria-hidden`) unless `label` is
  given, which makes it `role="img"` with an accessible name.
- `Button` — the spec's one action control, in six variants (`primary`, `secondary`, `outline`,
  `ghost`, `link`, `danger`) and three sizes. Renders a native `<button>`, or an `<a href>` when
  `href` is set. `loading` hides the label and icons without changing the width, shows a spinner
  and swaps the accessible name to `label`; `iconOnly` makes it square and named by `label`;
  `pressed` exposes `aria-pressed` with a fill, not only a hue; `disabled`, `block` and the
  per-part `classes` prop complete the set. Hover fills are `color-mix()` of the tokens, so a
  rebranded `primary` or `accent` carries them with it, and on a `primary` or `accent` section the
  variants invert on their own. `--eldra-button-radius`, `--eldra-button-line-height` and
  `--eldra-button-font-size-lg` restyle it without touching a class.
- `ButtonGroup` — the layout helper: a wrapping row with a `space-3` gap, or a segmented control
  with `attached` (`role="group"`, square inner corners, 1px neighbour overlap, the focused button
  raised above its neighbours). It is a container-query context, which is what lets an md Button
  inside it grow to the 2.75rem touch target when the block is narrower than 48rem.
- `FORM_SUBMITTING_KEY` — the injection key a form layout provides so that, while the form
  submits, its `type="submit"` Button becomes a loading button and every other action is disabled.
- `@eldrajs/ui/tailwind.css` gains `text-button-{sm,md,lg}`, `animate-eldra-spin` and
  `animate-eldra-pulse` (with the `eldra-spin`/`eldra-pulse` keyframes), and a `--container-tablet`
  key so `@max-tablet:` is the spec's "narrower than 48rem" container query.
- `VisuallyHidden` — content for assistive technology only, with `as` for the rendered element and
  `focusable` for the skip-link pattern.
- Messages: `useMessages`, `provideEldraUiMessages` and `MESSAGES_KEY` resolve the strings the
  components emit themselves in the order English defaults → provided → the component's `messages`
  prop. `enUS` is the default set; `@eldrajs/ui/messages/is-IS` now ships the Icelandic one.
- `cx` and `partClass` merge classes with a `tailwind-merge` instance extended with this package's
  own `@utility` classes (type styles, control heights, `target-min`/`target-touch`, the
  `eldra-focus` family, motion durations, layers and the spinner animation) as their matching or
  own class groups, so a consumer's `classes.container: 'text-lg'` now replaces `text-button-md`
  instead of landing beside it. `mixToward` builds the `color-mix(in oklab, …)` string that derived
  states use. `useUiId` produces SSR-safe ids and `useControllableModel` the controlled/
  uncontrolled `v-model` behaviour.
- `Link` — text navigation in three forms: `inline` (always underlined, 1px at 55% of the text
  colour thickening to 2px on hover), `standalone` (weight 600, optional trailing `arrow-right`
  that moves 2px right on hover, no underline at rest), and `external` (`target="_blank"`,
  `rel="noopener noreferrer"`, the `external-link` icon and visually hidden "(opens in a new tab)").
  `tone="muted"` is for footer and meta-line links. With no `href` it renders a
  `<span data-part="root">` with the same text and no link semantics, per the spec's "render plain
  text instead of a link." `as` takes a tag or a router-link component (a component receives the
  destination as `to`, matching Vue Router / NuxtLink). On a `primary` or `accent` section it
  inherits the section's contrast colour. `--eldra-link-radius` restyles the focus ring's corner
  radius.
- `@eldrajs/ui/tailwind.css` gains `eldra-link-radius` (Link's 2px focus-ring corner radius, with
  no radius token that small).
- `Button` — a `loading` button with no `label` now also warns once in development that it loses
  its accessible name while loading (the visible label is `visibility: hidden`), next to the
  existing icon-only warning.
- `@eldrajs/ui/tailwind.css` — `eldra-focus` and `eldra-focus-inset` now own the transition list of
  the element they sit on: one `transition` shorthand covering colour, border, text-decoration,
  `translate` and `opacity` at `duration-fast` and the ring's own `outline-width`/`box-shadow` at
  `duration-base`, plus the reduced-motion rule. Before this the ring never grew in — a component's
  own `transition-[…] duration-fast` was a later rule for the same shorthand property and replaced
  the ring's entries wholesale, so it snapped to full size. **If you put the focus ring on your own
  element, do not add a `transition-*`/`duration-*` utility beside it**; add the property you need
  to the ring's list instead. `motion-reduce:transition-none` is no longer needed and stays
  harmless where it is.
- `Button` — a disabled link button (`href` plus `disabled`) now keeps its `href` and gains
  `aria-disabled="true"` and `tabindex="-1"`, with navigation prevented on click. It used to drop
  the `href`, which also dropped `role="link"`, so assistive technology stopped naming the element
  exactly when the user needed to hear that it was unavailable.
- `Button` — `aria-pressed` is emitted only on a `<button>`; a `pressed` link button drops it (a
  link cannot be pressed) and warns in development. `pressed` on any variant but `outline` also
  warns: the design spec gives the toggle fill to `outline` alone, so the other variants look
  identical pressed and unpressed.
- `ButtonGroup` — the attached group raises the focused button with `z-10` inside an `isolate`
  context rather than `position: relative`. Every Button is already `relative`, so the old raise
  did nothing and the next button's 1px overlap covered the focus ring. Its inner corners and
  overlap are now logical (`rounded-s-none`, `rounded-e-none`, `-ms-px`), so a segmented control
  reads correctly in an RTL document.
- `cx` — `eldra-link-radius` (Link's focus-ring corner radius) is now registered in the `rounded`
  class group, so a consumer's `classes.root: 'rounded-full'` replaces it instead of landing
  beside it as an unmerged duplicate. A new spec,
  `src/__tests__/custom-utility-coverage.spec.ts`, parses every `@utility` out of `tailwind.css`
  and fails if any of them is not covered by the merge config, so the next custom utility cannot
  ship unregistered the same way.
- Messages — `opensInNewTab` (`en-US` "(opens in a new tab)", `is-IS` "(opnast í nýjum flipa)") is
  now parenthesised and lower-case, matching the design spec's own wording for the text a
  screen-reader appends after an external link's label.
- `Input` — single-line text entry in seven native types (`text`, `email`, `tel`, `number`,
  `search`, `url`, `password`) and three sizes (2rem / 2.5rem / 3rem). `leadingIcon` and the
  `leadingIcon` slot put a decorative icon inside the field; `clearable` (on by default for
  `type="search"`) adds a real `<button type="button">` that shows only while there is a value,
  empties the field and returns focus to it; the `suffix` slot shares the end-edge area with it.
  `invalid` sets `aria-invalid="true"` and draws the spec's 2px `danger` boundary without the value
  shifting a pixel; `describedBy`, `required`, `readonly` and `disabled` complete the states, and
  the per-part `classes` prop covers `root`, `leadingIcon`, `control`, `clearButton` and `suffix`.
  The focus ring is on the `<input>` itself and shows on *any* focus, pointer included, as the spec
  requires of text fields. `--eldra-input-radius`, `--eldra-control-font-size`,
  `--eldra-control-font-size-mobile`, `--eldra-control-line-height` and `--eldra-field-border-width`
  restyle it without touching a class.
- `Input` masks — `mask` takes a format such as `(###) ###-####` or `A#A #A#` (`#` a digit, `A` a
  letter, `*` either, everything else a separator). The field shows the formatted text while
  `v-model` stays the **raw** value, so what you submit is what you store. The engine is exported
  as `applyMask`, `stripMask` and `defaultCharacterMeaning` for the same job outside a component.
- `FIELD_KEY` / `FieldContext` — the injection key a field wrapper provides so the control inside it
  takes its `id`, `aria-describedby`, invalid and required state without any wiring. Any explicit
  prop on the control wins over it.
- `@eldrajs/ui/tailwind.css` gains `text-control{,-sm,-lg,-mobile}` (the compact-control type
  styles, on the spec's fixed 1.5rem line; `max-md:text-control-mobile` is the spec's viewport
  exception that keeps a focused field at 1rem below 48rem so iOS never zooms) and
  `eldra-field-invalid` (the second 1px line that makes a field's error boundary read as 2px).
- `cx` — `eldra-focus-always` no longer shares a class group with `eldra-focus`. It modifies the
  ring rather than replacing it, so `cx('eldra-focus eldra-focus-always')` used to collapse to
  `eldra-focus-always` alone: a `:focus` rule with no outline, infill or transition behind it. Any
  text field of your own that carries both classes now keeps both.
- Messages — `charactersLeft`, `resultsCount` and `viewAllResults` now read naturally at one
  ("1 character left", "1 result", "View 1 result"), in English and in Icelandic (which takes the
  singular for any count ending in 1 except 11).
- **The focus ring fades in instead of growing.** `eldra-focus`, `eldra-focus-always`,
  `eldra-focus-inset`, `eldra-focus-inset-always` and `eldra-focus-proxy` now draw the two-tone ring
  at its full 2px infill + 2px ring at all times and animate its opacity over `duration-base`,
  through a new registered custom property `--eldra-focus-alpha` (`@property`, `syntax: '<number>'`)
  feeding `color-mix()` into both shadow colours. Animating the geometry (an `outline-width` and a
  `box-shadow` spread from 0 to 2px) could never be smooth: browsers paint both at whole device
  pixels, so the growth had two or three frames and looked like a dropped-frame stutter. The
  resting and focused appearances are unchanged; only the arrival is. No component class changes.
  Engines without `color-mix` or without `@property` show the ring at full size with no fade, and
  forced-colours mode is unchanged (a static `outline` in the system `Highlight` colour).
  **If you restyle the ring**, note it is now one `box-shadow` pair rather than a `box-shadow` plus
  an `outline`, and `--eldra-focus-alpha` is what the `transition` list carries.
- **`Breadcrumb` — Task 8 of the "overlays, navigation, feedback" sub-project** (design spec's
  "Breadcrumb" section). A `<nav aria-label="Breadcrumb">` landmark wrapping an `<ol>`, one `<li>`
  per level: props `items` (`{ label, href? }[]`, root first — the last entry always renders as the
  current page, `<span aria-current="page">`, never a link, whatever `href` it carries), `collapseAfter`
  (default `1`, levels kept at the start), `keepLast` (default `2`, levels kept at the end), `linkAs`
  (every level link's tag/component, `Link`/`LogoItem`'s own `as` contract, named `linkAs` because
  this component's own root is spec-fixed at `<nav>` — the same reason `ContentCard`/`FeatureCard`/
  `ProductCard` use `linkAs` rather than `as`), `classes`. Parts (`data-part`): `root`, `list`,
  `item`, `link`, `current`, `separator`, `ellipsis`. No events, no slots — purely data-driven, the
  same shape `LogoItem` takes.

  The collapse (spec: "driven by the breadcrumb's own width, not the viewport") is pure CSS: a
  `@container` root plus the existing `--container-tablet` (48rem) breakpoint `Container`'s own
  gutters already use, so a middle level carries `@max-tablet:hidden` and the ellipsis carries
  `hidden @max-tablet:inline-flex` — no `ResizeObserver`, no JS width measurement. Activating the
  ellipsis (`Enter`/`Space`, native `<button type="button">` semantics — no keydown handling needed)
  sets one internal `expanded` ref that reveals every level and removes the ellipsis from the DOM
  for good, then moves focus to the first revealed link once Vue's next tick has rendered it. The
  ellipsis's accessible name is a new `showMoreLevels(n)` message ("Show 3 more levels", singular
  "Show 1 more level"); the landmark's own name is a new `breadcrumbLabel` message ("Breadcrumb"),
  both `en-US`/`is-IS`. The separator is an inline Tabler `chevron-right` SVG (`aria-hidden`), not
  text, so it is never announced. **No title is ever truncated** — the design spec is explicit
  ("Product titles are never truncated; the trail wraps") and binding over an earlier truncation
  rule in the task's own interface comment; see the README's Deviations entry. `Breadcrumb` also
  emits the spec's own `BreadcrumbList` JSON-LD from the same `items`, as a `<script type=
  "application/ld+json">` set with `v-text` (not `v-html` or `{{ }}` — see the README's Deviations
  entry for why). `README.md` gained the `Breadcrumb` Customisation row and four Deviations entries
  (no truncation, the SVG separator, the message-catalogue names and the `v-text` JSON-LD); the
  `linkAs` naming joins `ContentCard`/`FeatureCard`/`ProductCard` in the Customisation section's
  own `as`-vs-`linkAs` rule rather than getting a Deviations entry of its own. `docs/ui.md`'s
  "Navigation, overlays and feedback" list gained its line.
- **`Breadcrumb` fix: `keepLast: 0` no longer duplicates the whole trail.** `endItems` reached a
  bare `props.items.slice(-props.keepLast)`, and `Array.prototype.slice(-0)` is specified to
  behave as `slice(0)` — the whole array, not an empty one, because `-0` is not `< 0` — so the
  current page leaked into the collapsible middle as a demoted, non-current item while `endItems`
  rendered the entire trail again on top of it. Every level-count computation (`hasMiddle`,
  `startItems`, `middleItems`, `endItems`) now reads a clamped `effectiveKeepLast` (`Math.max
  (props.keepLast, 1)`) instead of the raw prop: the trail's last item is always the current page
  (see `BreadcrumbItem`'s own comment) and can never be collapsed away, so `keepLast: 0` behaves
  the same as `1` rather than losing that guarantee. New regression tests cover `keepLast: 0`,
  `collapseAfter: 0`, `collapseAfter + keepLast >= items.length`, and `keepLast > items.length`.
- **`Carousel`: a focused slide's own ring is no longer clipped by the track.** `overflow-x-auto`
  forces `overflow-y` to compute `auto` as well, so the track clipped a slide's `eldra-focus` ring
  (drawn outside the slide's own box as an outline/box-shadow pair) flat at its own edge on every
  side, leaving only the inner edge toward a neighbouring slide visible — seen on a focused
  `ProductCard` in a product row, and the same way on a gallery tile and a testimonial card. The
  track now carries padding sized from `--eldra-focus-offset` plus `--eldra-focus-width` (the
  ring's own reach, read from `tailwind.css`'s focus-ring utility rather than assumed), pulled back
  in by a negative margin of the same size so its rendered footprint — and every slide's position
  inside it — is unchanged, plus a matching scroll padding so `scroll-snap-align: start` still
  lands on a slide's own edge instead of the new padding in front of it.
- **`RangeSlider`'s own `inputs`-slot example (README, `CurrencyFields` story) now matches the
  wiring a consumer should actually ship**, not an unsafe shape. It passed the slot's `min`/`max`
  straight to the replacement field, which would have refused a keystroke `commit` was always
  going to clamp anyway (typing "1250" by way of "1" stops dead); used a visible `label`, doubling
  the name the row already shows beside the separator; and called `commit(end, next)` for its side
  effect without assigning the return back to the field's own model, which is the one thing that
  keeps a replacement field honest when a typed value snaps onto the thumb's current position —
  `commit` writes nothing and `change` never fires, so a field left showing its own stale number
  would keep a figure the control never applied. No component code changed; the example and the
  story now drop the field-level `min`/`max`, use `aria-label`, and assign `commit`'s return back.
