# Actions and forms

These are the buttons, links and fields a shopper uses to act and to answer. Use them for the cart, the checkout, filters and contact forms.

<script setup lang="ts">
import { reactive, ref } from 'vue';
import {
  Button,
  ButtonGroup,
  Checkbox,
  CheckboxGroup,
  CurrencyInput,
  DatePicker,
  FieldWrapper,
  FormLayout,
  Input,
  Link,
  QuantityStepper,
  Radio,
  RadioGroup,
  RangeSlider,
  SegmentedControl,
  Switch,
  TablerIcon,
  Textarea,
  UnitInput,
} from '@eldrajs/ui';

// Button and ButtonGroup
const adding = ref(false);
const view = ref<'grid' | 'list'>('grid');

// Input
const email = ref('');
const search = ref('');

// Textarea
const giftNote = ref('');

// UnitInput and CurrencyInput
const weight = ref<number | null>(0.45);
const giftCard = ref<number | null>(5000);

// DatePicker
const delivery = ref<string | null>('2026-12-18');
const stay = ref<[string | null, string | null]>(['2026-12-20', '2026-12-27']);

// QuantityStepper
const quantity = ref(1);

// Checkbox and CheckboxGroup
const terms = ref(false);
const materials = ref<string[]>(['merino']);
const materialOptions = [
  { value: 'merino', label: 'Merino wool' },
  { value: 'lopi', label: 'Icelandic lopi' },
  { value: 'cotton', label: 'Organic cotton' },
];

// Radio and RadioGroup
const shipping = ref('pickup');
const shippingOptions = [
  { value: 'pickup', label: 'Pick up in store', hint: 'Laugavegur 12, Reykjavík', meta: 'Free' },
  { value: 'dropp', label: 'Dropp locker', hint: '1–2 working days', meta: '790 kr.' },
  { value: 'home', label: 'Home delivery', hint: '2–3 working days', meta: '1.490 kr.' },
];
const wrap = ref<string | number>('none');

// SegmentedControl
const handover = ref('delivery');
const handoverOptions = [
  { value: 'delivery', label: 'Delivery' },
  { value: 'pickup', label: 'Pickup' },
];

// Switch
const inStockOnly = ref(true);
const giftReceipt = ref(false);

// RangeSlider
const price = ref<[number, number]>([5000, 25000]);
const isk = new Intl.NumberFormat('is-IS', { style: 'currency', currency: 'ISK', maximumFractionDigits: 0 });
const formatIsk = (value: number) => isk.format(value);

// FieldWrapper
const postcode = ref('10');

// FormLayout
const contact = reactive({ name: '', email: '', message: '' });
const sending = ref(false);
const sent = ref('');
function onContactSubmit({ event }: { event: SubmitEvent }) {
  event.preventDefault();
  sent.value = 'Thanks, we will answer within one working day.';
}
</script>

## Button and ButtonGroup

`Button` is the thing a shopper clicks to do something: add to cart, check out, remove a line. `ButtonGroup` lays related buttons out together, or joins them into one segmented control.

<div class="eldra-demo">
  <Button variant="primary" :loading="adding" label="Adding to cart" @click="adding = !adding">
    <template #leadingIcon><TablerIcon name="shopping-cart" /></template>
    Add to cart
  </Button>
  <Button variant="outline">Save for later</Button>
  <Button variant="ghost" icon-only label="Add Wool sweater to wishlist">
    <template #leadingIcon><TablerIcon name="heart" /></template>
  </Button>
  <ButtonGroup attached aria-label="View">
    <Button variant="outline" size="sm" :pressed="view === 'grid'" @click="view = 'grid'">Grid</Button>
    <Button variant="outline" size="sm" :pressed="view === 'list'" @click="view = 'list'">List</Button>
  </ButtonGroup>
</div>

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { Button, ButtonGroup, TablerIcon } from '@eldrajs/ui';

const adding = ref(false);
const view = ref<'grid' | 'list'>('grid');
</script>

<template>
  <Button variant="primary" :loading="adding" label="Adding to cart" @click="adding = !adding">
    <template #leadingIcon><TablerIcon name="shopping-cart" /></template>
    Add to cart
  </Button>
  <Button variant="outline">Save for later</Button>
  <Button variant="ghost" icon-only label="Add Wool sweater to wishlist">
    <template #leadingIcon><TablerIcon name="heart" /></template>
  </Button>
  <ButtonGroup attached aria-label="View">
    <Button variant="outline" size="sm" :pressed="view === 'grid'" @click="view = 'grid'"
      >Grid</Button
    >
    <Button variant="outline" size="sm" :pressed="view === 'list'" @click="view = 'list'"
      >List</Button
    >
  </ButtonGroup>
</template>
```

| Prop                     | Default  | What it does                                                               |
| ------------------------ | -------- | -------------------------------------------------------------------------- |
| `variant`                | required | `primary`, `secondary`, `outline`, `ghost`, `link` or `danger`.            |
| `size`                   | `md`     | `sm`, `md` or `lg`.                                                        |
| `type`                   | `button` | The native type. Use `submit` for the button that sends a form.            |
| `href`                   | none     | Renders a link that looks like a button. Use it only for navigation.       |
| `loading`                | `false`  | Shows a spinner and keeps the button's width.                              |
| `label`                  | none     | The name screen readers hear. Required with `icon-only` and while loading. |
| `attached` (ButtonGroup) | `false`  | Joins the buttons into one segmented control.                              |

::: tip
An icon-only button needs a `label` that names the action and the product, like "Add Wool sweater to wishlist".
:::

## Link

`Link` takes a shopper to another page. Use it inline in a sentence, or on its own as a "Shop all" link.

<div class="eldra-demo">
  <p style="margin: 0">Not sure about the fit? Read our <Link href="#size-guide">size guide</Link> first.</p>
  <Link href="#knitwear" variant="standalone" arrow>Shop all knitwear</Link>
  <Link href="#returns" tone="muted">Returns</Link>
</div>

```vue
<script setup lang="ts">
import { Link } from '@eldrajs/ui';
</script>

<template>
  <p style="margin: 0">
    Not sure about the fit? Read our <Link href="#size-guide">size guide</Link> first.
  </p>
  <Link href="#knitwear" variant="standalone" arrow>Shop all knitwear</Link>
  <Link href="#returns" tone="muted">Returns</Link>
</template>
```

| Prop       | Default   | What it does                                                    |
| ---------- | --------- | --------------------------------------------------------------- |
| `href`     | none      | Where the link goes. Without it, plain text is shown.           |
| `variant`  | `inline`  | `inline` inside a sentence, `standalone` for a link on its own. |
| `arrow`    | `false`   | Adds a trailing arrow to a standalone link.                     |
| `external` | `false`   | Opens in a new tab and says so to screen readers.               |
| `tone`     | `default` | `muted` for footer and meta links.                              |
| `as`       | `a`       | A router link component, such as `NuxtLink`.                    |

::: tip
A Link goes somewhere. An action that only looks like text, such as "Clear all", is a `Button` with `variant="link"`.
:::

## Input

`Input` is a single-line text field: an email, a name, a discount code or a search.

<div class="eldra-demo">
  <div style="width: 100%; max-width: 16rem"><Input v-model="email" type="email" placeholder="you@example.is" autocomplete="email" aria-label="Email" /></div>
  <div style="width: 100%; max-width: 16rem">
    <Input v-model="search" type="search" placeholder="Search sweaters" aria-label="Search">
      <template #leadingIcon><TablerIcon name="search" /></template>
    </Input>
  </div>
</div>

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { Input, TablerIcon } from '@eldrajs/ui';

const email = ref('');
const search = ref('');
</script>

<template>
  <div style="width: 100%; max-width: 16rem">
    <Input
      v-model="email"
      type="email"
      placeholder="you@example.is"
      autocomplete="email"
      aria-label="Email"
    />
  </div>
  <div style="width: 100%; max-width: 16rem">
    <Input v-model="search" type="search" placeholder="Search sweaters" aria-label="Search">
      <template #leadingIcon><TablerIcon name="search" /></template>
    </Input>
  </div>
</template>
```

| Prop           | Default           | What it does                                                              |
| -------------- | ----------------- | ------------------------------------------------------------------------- |
| `v-model`      | `''`              | The text in the field.                                                    |
| `type`         | `text`            | `text`, `email`, `tel`, `number`, `search`, `url` or `password`.          |
| `autocomplete` | none              | Lets the browser fill in personal data, such as `email` or `postal-code`. |
| `clearable`    | `true` for search | Shows a clear button while there is a value.                              |
| `mask`         | none              | A format like `###-####`. `#` is a digit, `A` a letter.                   |
| `size`         | `md`              | `sm`, `md` or `lg`.                                                       |

::: tip
A placeholder is an example, never the label. Put the field in a `FieldWrapper` to give it a visible label.
:::

## Textarea

`Textarea` is a multi-line text field, for a gift note or a message to the shop.

<div class="eldra-demo">
  <div style="width: 100%; max-width: 22rem"><Textarea v-model="giftNote" placeholder="Happy birthday, Anna!" :max-length="150" counter aria-label="Gift note" /></div>
</div>

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { Textarea } from '@eldrajs/ui';

const giftNote = ref('');
</script>

<template>
  <div style="width: 100%; max-width: 22rem">
    <Textarea
      v-model="giftNote"
      placeholder="Happy birthday, Anna!"
      :max-length="150"
      counter
      aria-label="Gift note"
    />
  </div>
</template>
```

| Prop         | Default | What it does                                           |
| ------------ | ------- | ------------------------------------------------------ |
| `v-model`    | `''`    | The text in the field.                                 |
| `max-length` | none    | The character limit the counter counts against.        |
| `counter`    | `false` | Shows "12 / 150" under the field.                      |
| `hard-limit` | `false` | Stops typing at the limit.                             |
| `min-height` | `5rem`  | The starting height. Size it to the answer you expect. |

## UnitInput and CurrencyInput

`UnitInput` is a number field that shows its unit, such as kilograms or percent. `CurrencyInput` is the same field for money.

<div class="eldra-demo">
  <UnitInput v-model="weight" unit="kilogram" locale="is-IS" label="Parcel weight" :step="0.05" />
  <CurrencyInput v-model="giftCard" currency="ISK" locale="is-IS" label="Gift card amount" :min="1000" :step="500" />
</div>

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { CurrencyInput, UnitInput } from '@eldrajs/ui';

const weight = ref<number | null>(0.45);
const giftCard = ref<number | null>(5000);
</script>

<template>
  <UnitInput v-model="weight" unit="kilogram" locale="is-IS" label="Parcel weight" :step="0.05" />
  <CurrencyInput
    v-model="giftCard"
    currency="ISK"
    locale="is-IS"
    label="Gift card amount"
    :min="1000"
    :step="500"
  />
</template>
```

| Prop                       | Default          | What it does                                               |
| -------------------------- | ---------------- | ---------------------------------------------------------- |
| `v-model`                  | none             | The value as a number, or `null` when empty.               |
| `unit` (UnitInput)         | none             | A unit name such as `kilogram`, `centimeter` or `percent`. |
| `currency` (CurrencyInput) | `USD`            | The currency code, such as `ISK` or `EUR`.                 |
| `locale`                   | the app's locale | How the number is written, such as `is-IS`.                |
| `min` / `max` / `step`     | `0` / none / `1` | The allowed range, and how far the arrow keys move.        |
| `label`                    | none             | A label of its own. Leave it out inside a `FieldWrapper`.  |

::: tip
The value is the amount people read: `5000` is 5.000 kr. It is not in minor units like `Price` takes.
:::

## DatePicker

A date field. People type the date in their own order (`13.12.2026` in Icelandic, `12/13/2026` in English) or pick it from the calendar button at the start of the field. It can also take a time of day, a range with a start and an end, or a time of day alone.

The field is split into segments. Focus selects one; Left and Right move between them, Up and Down change it, digits fill it and move on, and Backspace empties it. A pasted date is read whole. The calendar's month and year are buttons that open a month grid and a year grid, and with `time` a clock under the calendar opens the time view: hours and minutes with steps up and down, and a grid on each number.

<div class="eldra-demo">
  <div style="width: 16rem">
    <FieldWrapper label="Delivery date">
      <DatePicker v-model="delivery" locale="is-IS" clearable />
    </FieldWrapper>
  </div>
  <div style="width: 24rem">
    <FieldWrapper label="Stay">
      <DatePicker v-model="stay" mode="range" :months="2" locale="is-IS" />
    </FieldWrapper>
  </div>
</div>

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { DatePicker, FieldWrapper } from '@eldrajs/ui';

const delivery = ref<string | null>('2026-12-18');
const stay = ref<[string | null, string | null]>(['2026-12-20', '2026-12-27']);
</script>

<template>
  <FieldWrapper label="Delivery date">
    <DatePicker v-model="delivery" locale="is-IS" clearable />
  </FieldWrapper>
  <FieldWrapper label="Stay">
    <DatePicker v-model="stay" mode="range" :months="2" locale="is-IS" />
  </FieldWrapper>
</template>
```

| Prop            | Default          | What it does                                                                                                                                             |
| --------------- | ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `v-model`       | `undefined`      | The date, a `Date` or an ISO string (`2026-12-13`), or `[start, end]` for a range. Emptying a range's start gives `[null, end]`, so handle a null start. |
| `mode`          | `'single'`       | `single` for one date, `range` for a start and an end in two labelled fields, `time` for a time of day alone (`'09:30'`).                                |
| `time`          | `false`          | Adds a time of day, typed after the date (`13.12.2026 09:30`) or set in the time view.                                                                   |
| `minuteStep`    | `1`              | Minutes the time view's steps add. Its minute grid offers every `minuteStep` minutes when that is more than one, else every five.                        |
| `valueFormat`   | `'date'`         | What a new value is when none was given: a `Date`, or an ISO string with `'iso'`.                                                                        |
| `min` / `max`   | none             | The earliest and latest date. A date outside them cannot be typed or picked.                                                                             |
| `months`        | `1`              | How many months the calendar shows side by side.                                                                                                         |
| `inline`        | `false`          | Shows the calendar (or the time view) on its own, with no field and no popup.                                                                            |
| `autoApply`     | `true`           | A pick that completes the value applies it and closes the popup. With `false` the panel has Cancel and Apply (see below).                                |
| `openOnFocus`   | `true`           | Focusing a field, by a click or `Tab`, opens the popup and leaves focus in the field. With `false` only the calendar button and `Alt+ArrowDown` open it. |
| `clearable`     | `false`          | Shows a button that empties the field.                                                                                                                   |
| `disabled`      | `false`          | Turns off the fields, the buttons and the calendar.                                                                                                      |
| `readonly`      | `false`          | The date shows and can be selected but not changed, and the calendar does not open.                                                                      |
| `loading`       | `false`          | Marks the field busy and shows a spinner at its end.                                                                                                     |
| `weekStart`     | `1`              | The first day of the week, `0` for Sunday to `6` for Saturday.                                                                                           |
| `locale`        | the app's locale | The language of the month and day names, and the order dates are typed in unless `region` is set.                                                        |
| `region`        | `locale`         | The order dates are typed and shown in, such as `is-IS` for `14.12.2026`. Set it with `locale` for English names on Icelandic dates.                     |
| `name`          | none             | Posts the date with a form, as an ISO string.                                                                                                            |
| `size`          | `'md'`           | `sm`, `md` or `lg`. Matches the height of a text input.                                                                                                  |
| `placement`     | `'bottom-start'` | Where the calendar opens: under the field it was opened from (a range's end opens under the end), from its start. Read once.                             |
| `teleport`      | `true`           | Where the calendar popup is rendered: `true` for the page (or the dialog the field is in), a selector, or `false` to keep it in place. Read once.        |
| `classes`       | none             | Classes for the parts: `field`, `label`, `control`, `calendarButton`, `clearButton`, `panel` and `actions`.                                              |
| `@update:valid` | none             | Emitted once on mount and whenever it changes: `false` while typed text cannot be read or is outside `min`/`max`, `true` when it can.                    |

::: tip
The value keeps the type you give it: a `Date` comes back as a `Date`, a string as a string. In `time` mode it is always an `HH:mm` string.
:::

Cancel and Apply show wherever a pick does not finish the value:

| Where             | `autoApply: true`                                | `autoApply: false` |
| ----------------- | ------------------------------------------------ | ------------------ |
| Popup, date       | No row: the pick (a range's end) applies, closes | Cancel and Apply   |
| Popup, date+time  | Cancel and Apply: a day leaves the time to set   | Cancel and Apply   |
| Popup, time alone | Cancel and Apply                                 | Cancel and Apply   |
| `inline`          | No row: every pick applies at once               | Cancel and Apply   |

While the row shows, the panel holds its picks: Apply writes them, closes the popup and puts focus back on the field. Cancel, Escape, `Tab` out of the panel and a press outside it all drop them and leave the value as the panel found it. A date typed into the field while the panel is open is the field's own edit, written as it always is, and the panel follows it. An `inline` panel has no field, so `loading` marks it busy but shows no spinner.

Focus never falls to the page. The field and its buttons belong to the popup: `Tab` walks the field's stops, then the panel's, and from the panel's last stop closes it and moves on to whatever follows the picker (inside a modal dialog, the dialog's next stop). `Shift+Tab` from the panel's first stop goes back to the field. Escape closes the panel, or first a month, year, hour or minute grid open in it, and puts focus on the field; a dialog around the picker stays open. A press outside closes the panel and leaves focus on what was pressed. From the keyboard, `Alt+ArrowDown` in a field opens the panel if it is closed and moves focus into it: onto the chosen day, else today, else the nearest day allowed, or onto the hour in `time` mode. `Alt+ArrowUp` in the panel, like Escape, closes it, drops a held pick and puts focus back on the field. `ArrowUp` and `ArrowDown` alone step the selected part. Each field's description tells a screen reader so ("Alt+Down arrow to choose from the calendar."). Popup panels follow their field as the page scrolls; only their entrance animates. A click in a field selects the part under the pointer; `Tab` into a field selects its first part still to fill. When the shown months change, a polite live region says which months are in view.

`DateCalendar` is the calendar on its own, for a picker of your own (inside a `Popover`, say). Bind `v-model` for one date or `v-model:range` with `mode="range"`. It takes and gives a `CalendarDate`, `{ year, month, day }` with the month from 1 to 12, never a `Date` or a string, so a day never moves with the time zone. Build one from a `Date` or read one from text with `parseDateText`:

```ts
import { parseDateText, type CalendarDate } from '@eldrajs/ui';

const fromDate = (d: Date): CalendarDate => ({
  year: d.getFullYear(),
  month: d.getMonth() + 1,
  day: d.getDate(),
});
const typed = parseDateText('13.12.2026', 'is-IS')?.date;
```

With `mode="week"` it picks a whole week, by `weekStart`, from a press on any of its days. `v-model:range` holds the week as `[first day, last day]`. The `weekStatus` slot puts content of your own, such as a dot, at the end of each week's row, and the `weekStatus` prop says the same in words, since a dot tells a screen reader nothing:

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { DateCalendar, type CalendarDate, type CalendarDateRange } from '@eldrajs/ui';

const week = ref<CalendarDateRange>([
  { year: 2027, month: 1, day: 18 },
  { year: 2027, month: 1, day: 24 },
]);
const published = new Set(['2027-1-18']);
const isPublished = (d: CalendarDate) => published.has(`${d.year}-${d.month}-${d.day}`);
</script>

<template>
  <DateCalendar
    v-model:range="week"
    mode="week"
    :months="2"
    :week-status="(first) => (isPublished(first) ? 'Published' : 'Not published')"
  >
    <template #weekStatus="{ first, selected }">
      <span class="dot" :class="{ on: isPublished(first), selected }" />
    </template>
  </DateCalendar>
</template>
```

The week is read as "18 to 24 January 2027, selected, Published" (with "this week" for the one today is in). Up and Down move a week, Page Up and Page Down a month, Home and End to the month's first and last week. A week that starts before `min` or ends after `max` cannot be picked; to allow the week a date falls in, give that week's first day as `min`. The slot works in the other modes too. Keep buttons and links out of it.

::: warning
The slot is hidden from a screen reader, so its content needs a text alternative: give `weekStatus` whenever you fill it. Do not tell statuses apart by colour alone either; use a different shape, such as a filled and an open dot, or explain them in a key by the calendar.
:::

`markedDates` marks dates in every mode, such as public holidays. Give a map by ISO date, or a function from an ISO date:

```vue
<DateCalendar
  v-model="date"
  :marked-dates="{
    '2027-03-26': { label: 'Good Friday' },
    '2027-04-12': { label: 'Stocktaking', tone: 'neutral' },
  }"
/>
```

A marked date is bold and red (`--eldra-color-danger`), or bold in the text colour with `tone: 'neutral'`. On the chosen day or week it is underlined instead. The label shows when the pointer rests on the date, and a screen reader reads it with the date ("Friday, 26 March 2027, Good Friday") or, in `week` mode, with the week. The pointer's title does not reach touch or a sighted keyboard user, so list the labels near the calendar when people need them to choose. The package ships no dates of its own.

## QuantityStepper

`QuantityStepper` sets how many of an item go in the cart, with minus and plus buttons.

<div class="eldra-demo">
  <QuantityStepper v-model="quantity" :max="5" item-name="Wool sweater" />
  <QuantityStepper v-model="quantity" :max="5" size="sm" item-name="Wool sweater" />
  <QuantityStepper :model-value="1" disabled item-name="Lopi mittens" />
</div>

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { QuantityStepper } from '@eldrajs/ui';

const quantity = ref(1);
</script>

<template>
  <QuantityStepper v-model="quantity" :max="5" item-name="Wool sweater" />
  <QuantityStepper v-model="quantity" :max="5" size="sm" item-name="Wool sweater" />
  <QuantityStepper :model-value="1" disabled item-name="Lopi mittens" />
</template>
```

| Prop        | Default | What it does                                                                 |
| ----------- | ------- | ---------------------------------------------------------------------------- |
| `v-model`   | `min`   | The quantity.                                                                |
| `min`       | `1`     | The lowest quantity. A cart line never goes to 0.                            |
| `max`       | `99`    | The stock or the per-order limit.                                            |
| `item-name` | none    | Names the product on the buttons, such as "Increase quantity, Wool sweater". |
| `error`     | none    | A message under the stepper, such as "Only 5 left".                          |
| `size`      | `md`    | `md`, or `sm` for cart lines.                                                |

::: tip
In a cart list, always set `item-name`. Otherwise every line has the same "Increase quantity" button.
:::

## Checkbox and CheckboxGroup

`Checkbox` is one yes-or-no choice, such as accepting the terms. `CheckboxGroup` asks one question with several answers, such as a material filter.

<div class="eldra-demo">
  <Checkbox v-model="terms" required-mark>I accept the terms of sale</Checkbox>
  <CheckboxGroup v-model="materials" legend="Material" :options="materialOptions" />
</div>

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { Checkbox, CheckboxGroup } from '@eldrajs/ui';

const terms = ref(false);
const materials = ref<string[]>(['merino']);
const materialOptions = [
  { value: 'merino', label: 'Merino wool' },
  { value: 'lopi', label: 'Icelandic lopi' },
  { value: 'cotton', label: 'Organic cotton' },
];
</script>

<template>
  <Checkbox v-model="terms" required-mark>I accept the terms of sale</Checkbox>
  <CheckboxGroup v-model="materials" legend="Material" :options="materialOptions" />
</template>
```

| Prop                      | Default  | What it does                          |
| ------------------------- | -------- | ------------------------------------- |
| `v-model` (Checkbox)      | `false`  | Checked or not.                       |
| `hint` (Checkbox)         | none     | A second line under the label.        |
| `error`                   | none     | A message under the box or the group. |
| `v-model` (CheckboxGroup) | `[]`     | The checked values, as an array.      |
| `legend` (CheckboxGroup)  | required | The question the group answers.       |
| `options` (CheckboxGroup) | required | Each option's `value` and `label`.    |

## RadioGroup and Radio

`RadioGroup` asks a question with one answer, such as the delivery method. Use `Radio` alone when the options sit apart in your own layout.

<div class="eldra-demo">
  <div style="width: 100%; max-width: 24rem"><RadioGroup v-model="shipping" legend="Delivery" layout="cards" :options="shippingOptions" /></div>
  <div role="radiogroup" aria-label="Gift wrapping">
    <Radio v-model="wrap" name="wrap" value="none" label="No gift wrapping" />
    <Radio v-model="wrap" name="wrap" value="paper" label="Gift wrapping" hint="Recycled paper, 490 kr." />
  </div>
</div>

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { Radio, RadioGroup } from '@eldrajs/ui';

const shipping = ref('pickup');
const shippingOptions = [
  { value: 'pickup', label: 'Pick up in store', hint: 'Laugavegur 12, Reykjavík', meta: 'Free' },
  { value: 'dropp', label: 'Dropp locker', hint: '1–2 working days', meta: '790 kr.' },
  { value: 'home', label: 'Home delivery', hint: '2–3 working days', meta: '1.490 kr.' },
];
const wrap = ref<string | number>('none');
</script>

<template>
  <div style="width: 100%; max-width: 24rem">
    <RadioGroup v-model="shipping" legend="Delivery" layout="cards" :options="shippingOptions" />
  </div>
  <div role="radiogroup" aria-label="Gift wrapping">
    <Radio v-model="wrap" name="wrap" value="none" label="No gift wrapping" />
    <Radio
      v-model="wrap"
      name="wrap"
      value="paper"
      label="Gift wrapping"
      hint="Recycled paper, 490 kr."
    />
  </div>
</template>
```

| Prop                       | Default          | What it does                                                      |
| -------------------------- | ---------------- | ----------------------------------------------------------------- |
| `v-model`                  | none             | The chosen value.                                                 |
| `options` (RadioGroup)     | required         | Each option's `value`, `label`, and optional `hint` and `meta`.   |
| `legend` (RadioGroup)      | none             | The question the group answers.                                   |
| `layout` (RadioGroup)      | `vertical`       | `vertical`, `row`, or `cards` for delivery and payment choices.   |
| `error` (RadioGroup)       | none             | A message under the options.                                      |
| `value` and `name` (Radio) | `value` required | This radio's own value, and the name it shares with its siblings. |

::: tip
Keep a group to about six options. With more, use a `Select`.
:::

## SegmentedControl

`SegmentedControl` picks one of two to four short choices, drawn as joined buttons, such as delivery or pickup.

<div class="eldra-demo">
  <SegmentedControl v-model="handover" ariaLabel="How to get your order" :options="handoverOptions" />
</div>

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { SegmentedControl } from '@eldrajs/ui';

const handover = ref('delivery');
const handoverOptions = [
  { value: 'delivery', label: 'Delivery' },
  { value: 'pickup', label: 'Pickup' },
];
</script>

<template>
  <SegmentedControl
    v-model="handover"
    ariaLabel="How to get your order"
    :options="handoverOptions"
  />
</template>
```

| Prop        | Default   | What it does                                                           |
| ----------- | --------- | ---------------------------------------------------------------------- |
| `v-model`   | none      | The chosen value.                                                      |
| `options`   | required  | Each option's `value` and `label`, and optional `icon` and `disabled`. |
| `ariaLabel` | required  | The control's name for screen readers. It is never shown.              |
| `size`      | `md`      | `md` or `sm`.                                                          |
| `fill`      | `false`   | Fills the container, with every option the same width.                 |
| `icon-only` | `false`   | Shows only the icons. An option without an icon still shows its label. |
| `name`      | generated | The field name when the control is part of a posted form.              |
| `disabled`  | `false`   | No option can be chosen.                                               |

For a visible label, help text or an error, put it in a `FieldWrapper` with `group`.

::: tip
For more choices, or longer ones, use a `RadioGroup` or a `Select`.
:::

## Switch

`Switch` turns a setting on or off at once, such as an "In stock only" filter.

<div class="eldra-demo">
  <Switch v-model="inStockOnly" size="sm">In stock only</Switch>
  <Switch v-model="giftReceipt" description="Prices are left off the receipt.">Gift receipt</Switch>
</div>

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { Switch } from '@eldrajs/ui';

const inStockOnly = ref(true);
const giftReceipt = ref(false);
</script>

<template>
  <Switch v-model="inStockOnly" size="sm">In stock only</Switch>
  <Switch v-model="giftReceipt" description="Prices are left off the receipt.">Gift receipt</Switch>
</template>
```

| Prop          | Default | What it does                                             |
| ------------- | ------- | -------------------------------------------------------- |
| `v-model`     | `false` | On or off.                                               |
| `description` | none    | A second line under the label.                           |
| `size`        | `md`    | `md`, or `sm` for filter bars.                           |
| `disabled`    | `false` | The switch cannot be changed.                            |
| `name`        | none    | The field name when the switch is part of a posted form. |

::: tip
A switch acts at once. For a choice that is only saved when a form is sent, use a `Checkbox`.
:::

## RangeSlider

`RangeSlider` picks a span of numbers with two handles, such as a price filter.

<div class="eldra-demo">
  <div style="width: 100%; max-width: 22rem"><RangeSlider v-model="price" label="Price" :min="0" :max="40000" :step="1000" :format-value="formatIsk" inputs /></div>
</div>

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { RangeSlider } from '@eldrajs/ui';

const price = ref<[number, number]>([5000, 25000]);
const isk = new Intl.NumberFormat('is-IS', {
  style: 'currency',
  currency: 'ISK',
  maximumFractionDigits: 0,
});
const formatIsk = (value: number) => isk.format(value);
</script>

<template>
  <div style="width: 100%; max-width: 22rem">
    <RangeSlider
      v-model="price"
      label="Price"
      :min="0"
      :max="40000"
      :step="1000"
      :format-value="formatIsk"
      inputs
    />
  </div>
</template>
```

| Prop           | Default                    | What it does                                                   |
| -------------- | -------------------------- | -------------------------------------------------------------- |
| `v-model`      | `[min, max]`               | The chosen span, lowest first.                                 |
| `min` / `max`  | `0` / `100`                | The ends of the track.                                         |
| `step`         | `1`                        | How far one move goes. For ISK prices, 100 or 1000 works well. |
| `label`        | none                       | The visible name, such as "Price". It also names both handles. |
| `format-value` | the locale's number format | How numbers are written and read aloud, such as `5.000 kr.`    |
| `inputs`       | `false`                    | Adds typed "from" and "to" fields under the track.             |

::: tip
Run the filter on `@change`, not on every `v-model` update. `change` fires once, when the shopper lets go.
:::

## FieldWrapper

`FieldWrapper` gives a field its label, help text and error message. Put any input from this page inside it.

<div class="eldra-demo">
  <div style="width: 100%; max-width: 18rem">
    <FieldWrapper label="Email" required help="We send the receipt here.">
      <Input v-model="email" type="email" autocomplete="email" />
    </FieldWrapper>
  </div>
  <div style="width: 100%; max-width: 18rem">
    <FieldWrapper label="Postcode" required error="Enter a three-digit postcode, like 101.">
      <Input v-model="postcode" inputmode="numeric" autocomplete="postal-code" />
    </FieldWrapper>
  </div>
</div>

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { FieldWrapper, Input } from '@eldrajs/ui';

const email = ref('');
const postcode = ref('10');
</script>

<template>
  <div style="width: 100%; max-width: 18rem">
    <FieldWrapper label="Email" required help="We send the receipt here.">
      <Input v-model="email" type="email" autocomplete="email" />
    </FieldWrapper>
  </div>
  <div style="width: 100%; max-width: 18rem">
    <FieldWrapper label="Postcode" required error="Enter a three-digit postcode, like 101.">
      <Input v-model="postcode" inputmode="numeric" autocomplete="postal-code" />
    </FieldWrapper>
  </div>
</template>
```

| Prop       | Default | What it does                                                    |
| ---------- | ------- | --------------------------------------------------------------- |
| `label`    | none    | The visible label, written as a noun ("Postcode").              |
| `required` | `false` | Shows `*` and makes the field required.                         |
| `optional` | `false` | Shows "(optional)". Use it on the few fields that are.          |
| `help`     | none    | A short instruction under the field.                            |
| `error`    | none    | The error message. The field is marked invalid while it is set. |
| `group`    | `false` | Wraps a set of checkboxes or radios that answer one question.   |

::: tip
An error says how to fix the answer, such as "Enter a three-digit postcode, like 101". "Invalid input" helps no one.
:::

## FormLayout

`FormLayout` is the form itself: the fields in one or two columns, the buttons under them, and focus moved to the first error on submit.

<div class="eldra-demo">
  <div style="width: 100%; max-width: 32rem">
    <FormLayout heading="Ask about this sweater" :heading-level="3" :submitting="sending" :status-message="sent" @submit="onContactSubmit">
      <FieldWrapper label="Name" required><Input v-model="contact.name" autocomplete="name" /></FieldWrapper>
      <FieldWrapper label="Email" required><Input v-model="contact.email" type="email" autocomplete="email" /></FieldWrapper>
      <FieldWrapper label="Message" required>
        <Textarea v-model="contact.message" placeholder="Does the large fit a 104 cm chest?" />
      </FieldWrapper>
      <template #actions>
        <Button variant="primary" type="submit" label="Sending your question">Send question</Button>
      </template>
    </FormLayout>
  </div>
</div>

```vue
<script setup lang="ts">
import { reactive, ref } from 'vue';
import { Button, FieldWrapper, FormLayout, Input, Textarea } from '@eldrajs/ui';

const contact = reactive({ name: '', email: '', message: '' });
const sending = ref(false);
const sent = ref('');

function onContactSubmit({ event }: { event: SubmitEvent }) {
  event.preventDefault();
  sent.value = 'Thanks, we will answer within one working day.';
}
</script>

<template>
  <div style="width: 100%; max-width: 32rem">
    <FormLayout
      heading="Ask about this sweater"
      :heading-level="3"
      :submitting="sending"
      :status-message="sent"
      @submit="onContactSubmit"
    >
      <FieldWrapper label="Name" required
        ><Input v-model="contact.name" autocomplete="name"
      /></FieldWrapper>
      <FieldWrapper label="Email" required
        ><Input v-model="contact.email" type="email" autocomplete="email"
      /></FieldWrapper>
      <FieldWrapper label="Message" required>
        <Textarea v-model="contact.message" placeholder="Does the large fit a 104 cm chest?" />
      </FieldWrapper>
      <template #actions>
        <Button variant="primary" type="submit" label="Sending your question">Send question</Button>
      </template>
    </FormLayout>
  </div>
</template>
```

| Prop             | Default  | What it does                                                                     |
| ---------------- | -------- | -------------------------------------------------------------------------------- |
| `layout`         | `single` | `single`, `two` for a two-column grid, or `inline` for one field and one button. |
| `heading`        | none     | A visible title that names the form.                                             |
| `aria-label`     | none     | Names the form when it has no visible heading.                                   |
| `submitting`     | `false`  | Shows the submit button loading and disables the other actions.                  |
| `status-message` | none     | A sentence read aloud to screen readers, such as "Thanks, you're subscribed".    |

::: tip
`@submit` hands you `{ event, data }` and leaves the native post alone. Call `event.preventDefault()` when you send the form with script.
:::

## AddressFields

`AddressFields` is a delivery address in four fields: country, street, postcode and town. Give it the
address reads from `@eldrajs/sdk` and it fills in what Iceland's address register knows, as Eldra's
hosted checkout does: the street offers addresses from three letters, a picked address fills in its
postcode, and a whole postcode fills in its town. Nothing typed by hand is ever replaced, nothing has
to be picked, and the browser's own address autofill still works.

```vue
<script setup lang="ts">
import { reactive } from 'vue';
import { createAddressLookup, ELDRA_SAME_ORIGIN_LOOKUP_PATH } from '@eldrajs/sdk';
import { AddressFields, FormLayout } from '@eldrajs/ui';

// A site Eldra's router serves reads its own host; leave `baseUrl` out on any other site.
const lookup = createAddressLookup({ baseUrl: ELDRA_SAME_ORIGIN_LOOKUP_PATH });
const address = reactive({ country: 'IS', street: '', postcode: '', city: '' });
</script>

<template>
  <FormLayout layout="two">
    <AddressFields
      v-model:country="address.country"
      v-model:street="address.street"
      v-model:postcode="address.postcode"
      v-model:city="address.city"
      :countries="[
        { value: 'IS', label: 'Iceland' },
        { value: 'NO', label: 'Norway' },
      ]"
      :lookup="lookup"
    />
  </FormLayout>
</template>
```

- **Countries.** `countries` names the choices in the page's language. With fewer than two there is
  no country field.
- **Fields.** `names`, `ids` and `errors` are per field (`country`, `street`, `postcode`, `city`);
  `required` marks them all. The default slot goes after the street, for a second address line.
- **Labels.** The `addressCountry`, `addressStreet`, `addressPostcode` and `addressCity` messages,
  in English and Icelandic; `addressSource` is the register's credit under the suggestions, which
  its terms require.
- **Your own fields.** A form whose fields are its own (a vee-validate form, say) uses
  `useAddressAutofill`, the composable `AddressFields` is drawn from.

## SiteForm

`SiteForm` draws a form the merchant built in Studio, such as a contact or newsletter form, and sends the answers to Eldra. There is no live example here, because it needs the Eldra SDK and a real shop to read the form from.

```vue
<script setup lang="ts">
import { createEldraClient } from '@eldrajs/sdk';
import { SiteForm } from '@eldrajs/ui';

const eldra = createEldraClient({ orgId: useRuntimeConfig().public.eldraOrgId });
const { data: contact } = await useAsyncData('form:contact', () => eldra.forms.get('contact'));
</script>

<template>
  <SiteForm :definition="contact" :client="eldra" locale="is-IS" heading="Contact us" />
</template>
```

| Prop           | Default  | What it does                                                                    |
| -------------- | -------- | ------------------------------------------------------------------------------- |
| `client`       | required | The Eldra SDK client. It reads the form and sends the answers.                  |
| `locale`       | required | The shopper's language, such as `is-IS`. It picks the labels.                   |
| `definition`   | none     | The form, read in your data loader so it is in the server-rendered page.        |
| `form-key`     | none     | The form's key. Use it instead of `definition` to read the form in the browser. |
| `layout`       | `single` | `single`, `two` or `inline`.                                                    |
| `submit-label` | "Send"   | The submit button's text.                                                       |

::: tip
Pass `definition` rather than only `form-key`. Then the form is in the first HTML, and shoppers never see it load.
:::
