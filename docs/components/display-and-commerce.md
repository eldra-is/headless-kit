# Display and commerce

These components show things: products, prices, stock, people, pictures and icons. They also cover the moments in between, when a list is empty or still loading.

Props that take an icon expect a Vue component that draws an `<svg>`. The examples import them from `@tabler/icons-vue`, but any icon component works.

<script setup lang="ts">
import { h, ref } from 'vue';
import {
  Avatar,
  AvatarGroup,
  Badge,
  Button,
  ContentCard,
  EmptyState,
  FeatureCard,
  Icon,
  Image,
  LogoItem,
  Price,
  ProductCard,
  ProgressBar,
  Rating,
  Skeleton,
  Spinner,
  StockBadge,
  TablerIcon,
} from '@eldrajs/ui';

// The examples' code blocks import these from @tabler/icons-vue. That package is not installed
// on this site, so the live page draws the same Tabler outlines with a tiny component.
function tablerOutline(paths: string[]) {
  return () =>
    h(
      'svg',
      {
        xmlns: 'http://www.w3.org/2000/svg',
        width: 24,
        height: 24,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        'stroke-width': 1.75,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
      },
      paths.map((d) => h('path', { d }))
    );
}

const IconCheck = tablerOutline(['M5 12l5 5l10 -10']);
const IconLeaf = tablerOutline([
  'M5 21c.5 -4.5 2.5 -8 7 -10',
  'M9 18c6.218 0 10.5 -3.288 11 -12v-2h-4.014c-9 0 -11.986 4 -12 9c0 1 0 3 2 5h3l.014 0',
]);
const IconTruck = tablerOutline([
  'M5 17a2 2 0 1 0 4 0a2 2 0 1 0 -4 0',
  'M15 17a2 2 0 1 0 4 0a2 2 0 1 0 -4 0',
  'M5 17h-2v-11a1 1 0 0 1 1 -1h9v12m-4 0h6m4 0h2v-6h-8m0 -5h5l3 5',
]);
const IconRecycle = tablerOutline([
  'M12 17l-2 2l2 2',
  'M10 19h9a2 2 0 0 0 1.75 -2.75l-.55 -1',
  'M8.536 11l-.732 -2.732l-2.732 .732',
  'M7.804 8.268l-4.5 7.794a2 2 0 0 0 1.506 2.89l1.141 .024',
  'M15.464 11l2.732 .732l.732 -2.732',
  'M18.196 11.732l-4.5 -7.794a2 2 0 0 0 -3.256 -.14l-.591 .976',
]);
const IconHeart = tablerOutline([
  'M19.5 12.572l-7.5 7.428l-7.5 -7.428a5 5 0 1 1 7.5 -6.566a5 5 0 1 1 7.5 6.572',
]);

// A drawn picture stands in for product photography, so the page loads nothing from outside.
function picture(fill: string, accent: string, width = 640, height = 800) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="${width}" height="${height}" fill="${fill}"/><rect x="${width * 0.2}" y="${height * 0.22}" width="${width * 0.6}" height="${height * 0.6}" rx="24" fill="${accent}"/><circle cx="${width / 2}" cy="${height * 0.38}" r="${Math.min(width, height) * 0.1}" fill="#ffffff" fill-opacity="0.35"/></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const sweater = {
  title: 'Lopapeysa wool sweater',
  url: '/products/lopapeysa',
  vendor: 'Hekla Knitwear',
  featuredImage: {
    src: picture('#e7ded1', '#a9895f'),
    alt: 'Oatmeal wool sweater, folded',
    width: 640,
    height: 800,
  },
  price: { amount: 18990, compareAt: 23990 },
  rating: { value: 4.5, count: 128 },
  colours: [
    { name: 'Oatmeal', swatch: '#e7ded1' },
    { name: 'Charcoal', swatch: '#2f2f2f' },
    { name: 'Moss', swatch: '#4d5a45' },
    { name: 'Clay', swatch: '#8c3b2a' },
  ],
  badge: { variant: 'sale' as const },
  stock: 'low' as const,
};

const beanie = {
  title: 'Ribbed wool beanie',
  url: '/products/ribbed-beanie',
  featuredImage: {
    src: picture('#d9e0e6', '#3c5a75'),
    alt: 'Navy ribbed beanie',
    width: 640,
    height: 800,
  },
  price: { amount: 5990 },
  badge: { variant: 'new' as const },
};

const mittens = {
  title: 'Patterned mittens',
  url: '/products/patterned-mittens',
  featuredImage: {
    src: picture('#efe4dc', '#8c3b2a'),
    alt: 'Red patterned mittens',
    width: 640,
    height: 800,
  },
  price: { amount: 4490 },
  available: false,
};

const lastAdded = ref('');
function onQuickAdd(product: { title: string }) {
  lastAdded.value = product.title;
}

const journalImage = {
  src: picture('#dfe7dc', '#4d5a45', 900, 600),
  alt: 'Sheep grazing on a green hillside',
  width: 900,
  height: 600,
};

const scarfPhoto = {
  src: picture('#e7ded1', '#a9895f', 800, 600),
  alt: 'Oatmeal wool scarf on a wooden table',
  width: 800,
  height: 600,
};

const makers = [
  { name: 'Guðrún Jónsdóttir' },
  { name: 'Sigríður Ólafsdóttir' },
  { name: 'Anna Björk' },
  { name: 'Helga Stefánsdóttir' },
  { name: 'Þóra Magnúsdóttir' },
];

const retrying = ref(false);
function onRetry() {
  retrying.value = true;
  setTimeout(() => {
    retrying.value = false;
  }, 1500);
}
</script>

## Badge, StockBadge

`Badge` is a short label on a product or in a list, such as "New" or "−20%". `StockBadge` says whether a product is in stock.

<div class="eldra-demo">
  <Badge variant="new" label="New" />
  <Badge variant="sale" label="−20%" hidden-suffix=" off" />
  <Badge tone="success" :icon="IconLeaf" label="Organic wool" />
  <Badge outline label="Sold out" />
  <Badge pill label="Knitwear" />
  <StockBadge level="in" />
  <StockBadge level="low" :quantity="3" />
  <StockBadge level="out" />
</div>

```vue
<script setup lang="ts">
import { Badge, StockBadge } from '@eldrajs/ui';
import { IconLeaf } from '@tabler/icons-vue';
</script>

<template>
  <Badge variant="new" label="New" />
  <Badge variant="sale" label="−20%" hidden-suffix=" off" />
  <Badge tone="success" :icon="IconLeaf" label="Organic wool" />
  <Badge outline label="Sold out" />
  <Badge pill label="Knitwear" />
  <StockBadge level="in" />
  <StockBadge level="low" :quantity="3" />
  <StockBadge level="out" />
</template>
```

| Prop                    | Default     | What it does                                                                  |
| ----------------------- | ----------- | ----------------------------------------------------------------------------- |
| `label`                 | none        | The badge text. You can also put the text in the default slot.                |
| `variant`               | `'none'`    | `'sale'` or `'new'` gives the badge its fixed shop colour.                    |
| `tone`                  | `'neutral'` | The colour: `neutral`, `primary`, `accent`, `success`, `warning` or `danger`. |
| `icon`                  | none        | A small icon before the text.                                                 |
| `hiddenSuffix`          | none        | Extra words only screen readers hear, such as `" off"` after "−20%".          |
| `level` (StockBadge)    | required    | `'in'`, `'low'`, `'out'` or `'preorder'`. Picks the colour, icon and text.    |
| `quantity` (StockBadge) | none        | The number in the low-stock text, such as "only 3 left".                      |
| `message` (StockBadge)  | none        | Your own text instead of the default one.                                     |

::: tip
A `success`, `warning` or `danger` badge needs an `icon`. Colour alone is not enough for people who cannot see it.
:::

## Price

`Price` formats an amount in the shop's currency, with the old price struck through during a sale.

<div class="eldra-demo">
  <Price :amount="18990" currency="ISK" locale="is-IS" />
  <Price :amount="18990" :compare-at="23990" currency="ISK" locale="is-IS" size="lg" />
  <Price :amount="4490" from currency="ISK" locale="is-IS" size="sm" />
</div>

```vue
<script setup lang="ts">
import { Price } from '@eldrajs/ui';
</script>

<template>
  <Price :amount="18990" currency="ISK" locale="is-IS" />
  <Price :amount="18990" :compare-at="23990" currency="ISK" locale="is-IS" size="lg" />
  <Price :amount="4490" from currency="ISK" locale="is-IS" size="sm" />
</template>
```

| Prop        | Default            | What it does                                                                      |
| ----------- | ------------------ | --------------------------------------------------------------------------------- |
| `amount`    | required           | The price in minor units. ISK has none, so `18990` shows as 18.990 kr.            |
| `compareAt` | none               | The old price. When it is higher than `amount`, the price shows as a sale.        |
| `currency`  | the app's currency | An ISO 4217 code, such as `'ISK'` or `'EUR'`.                                     |
| `locale`    | the app's locale   | How the number is written, such as `'is-IS'` or `'en-GB'`.                        |
| `size`      | `'md'`             | `'sm'`, `'md'` or `'lg'`.                                                         |
| `from`      | `false`            | Adds "From" before the price, for products whose variants cost different amounts. |

::: tip
Always pass amounts in minor units. `1299` is 12,99 € in euros but 1.299 kr in krónur.
:::

## Rating

`Rating` shows a product's average review score as stars, with the number of reviews.

<div class="eldra-demo">
  <Rating :value="4.5" :count="128" />
  <Rating :value="4" :count="12" href="#reviews" size="lg" />
  <Rating :value="0" />
</div>

```vue
<script setup lang="ts">
import { Rating } from '@eldrajs/ui';
</script>

<template>
  <Rating :value="4.5" :count="128" />
  <Rating :value="4" :count="12" href="#reviews" size="lg" />
  <Rating :value="0" />
</template>
```

| Prop        | Default  | What it does                                                                     |
| ----------- | -------- | -------------------------------------------------------------------------------- |
| `value`     | required | The average score out of 5. It is drawn to the nearest half star.                |
| `count`     | `0`      | How many reviews there are. With `0`, the rating shows a "no reviews yet" state. |
| `showValue` | `true`   | Shows the number, such as "4.5", next to the stars.                              |
| `showCount` | `true`   | Shows the review count.                                                          |
| `href`      | none     | Makes the whole rating a link to the reviews.                                    |
| `size`      | `'md'`   | `'md'` or `'lg'`.                                                                |

## ProductCard

`ProductCard` is the product tile for grids, carousels and search results. It shows the picture, title, price, rating, colours and a quick-add button.

<div class="eldra-demo" style="display: grid; grid-template-columns: repeat(auto-fill, minmax(12rem, 1fr)); gap: 1.5rem">
  <ProductCard :product="sweater" show-vendor currency="ISK" locale="is-IS" @quick-add="onQuickAdd" />
  <ProductCard :product="beanie" currency="ISK" locale="is-IS" @quick-add="onQuickAdd" />
  <ProductCard :product="mittens" currency="ISK" locale="is-IS" @quick-add="onQuickAdd" />
  <p v-if="lastAdded">Added to cart: {{ lastAdded }}</p>
</div>

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { ProductCard } from '@eldrajs/ui';

const sweater = {
  title: 'Lopapeysa wool sweater',
  url: '/products/lopapeysa',
  vendor: 'Hekla Knitwear',
  featuredImage: {
    src: '/images/lopapeysa.jpg',
    alt: 'Oatmeal wool sweater, folded',
    width: 640,
    height: 800,
  },
  price: { amount: 18990, compareAt: 23990 },
  rating: { value: 4.5, count: 128 },
  colours: [
    { name: 'Oatmeal', swatch: '#e7ded1' },
    { name: 'Charcoal', swatch: '#2f2f2f' },
    { name: 'Moss', swatch: '#4d5a45' },
    { name: 'Clay', swatch: '#8c3b2a' },
  ],
  badge: { variant: 'sale' as const },
  stock: 'low' as const,
};

const beanie = {
  title: 'Ribbed wool beanie',
  url: '/products/ribbed-beanie',
  featuredImage: { src: '/images/beanie.jpg', alt: 'Navy ribbed beanie', width: 640, height: 800 },
  price: { amount: 5990 },
  badge: { variant: 'new' as const },
};

const mittens = {
  title: 'Patterned mittens',
  url: '/products/patterned-mittens',
  featuredImage: {
    src: '/images/mittens.jpg',
    alt: 'Red patterned mittens',
    width: 640,
    height: 800,
  },
  price: { amount: 4490 },
  available: false,
};

const lastAdded = ref('');
function onQuickAdd(product: { title: string }) {
  lastAdded.value = product.title;
}
</script>

<template>
  <div
    style="display: grid; grid-template-columns: repeat(auto-fill, minmax(12rem, 1fr)); gap: 1.5rem"
  >
    <ProductCard
      :product="sweater"
      show-vendor
      currency="ISK"
      locale="is-IS"
      @quick-add="onQuickAdd"
    />
    <ProductCard :product="beanie" currency="ISK" locale="is-IS" @quick-add="onQuickAdd" />
    <ProductCard :product="mittens" currency="ISK" locale="is-IS" @quick-add="onQuickAdd" />
    <p v-if="lastAdded">Added to cart: {{ lastAdded }}</p>
  </div>
</template>
```

| Prop         | Default            | What it does                                                                                                  |
| ------------ | ------------------ | ------------------------------------------------------------------------------------------------------------- |
| `product`    | required           | The product: `title`, `url` and `price` are required; picture, rating, colours, badge and stock are optional. |
| `quickAdd`   | `true`             | Shows the quick-add button. Clicking it emits `quick-add` with the product.                                   |
| `showVendor` | `false`            | Shows the brand or maker above the title.                                                                     |
| `ratio`      | `'4x5'`            | The picture's shape: `'4x5'`, `'1x1'` or `'3x4'`.                                                             |
| `currency`   | the app's currency | The currency the price is shown in.                                                                           |
| `loading`    | `false`            | Draws a placeholder card while the product loads.                                                             |

::: tip
Set `available: false` on a sold-out product. The card then dims the picture, shows "Sold out" and disables quick add.
:::

## ContentCard

`ContentCard` links to a journal post, guide or collection, with a picture, a short excerpt and a date.

<div class="eldra-demo" style="display: grid; grid-template-columns: repeat(auto-fill, minmax(15rem, 1fr)); gap: 1.5rem">
  <ContentCard
    title="How Icelandic wool is spun"
    href="/journal/how-wool-is-spun"
    :image="journalImage"
    eyebrow="Journal"
    excerpt="From the autumn round-up to the spinning mill: a short guide to where your sweater starts."
    date="2026-11-14"
    meta="4 min read"
    locale="en-GB"
  />
  <ContentCard
    title="Winter delivery dates"
    href="/journal/winter-delivery"
    variant="surface"
    eyebrow="Update"
    excerpt="Order by 18 December for delivery in Iceland before Christmas."
    cue="Read the update"
  />
</div>

```vue
<script setup lang="ts">
import { ContentCard } from '@eldrajs/ui';

const journalImage = {
  src: '/images/sheep.jpg',
  alt: 'Sheep grazing on a green hillside',
  width: 900,
  height: 600,
};
</script>

<template>
  <div
    style="display: grid; grid-template-columns: repeat(auto-fill, minmax(15rem, 1fr)); gap: 1.5rem"
  >
    <ContentCard
      title="How Icelandic wool is spun"
      href="/journal/how-wool-is-spun"
      :image="journalImage"
      eyebrow="Journal"
      excerpt="From the autumn round-up to the spinning mill: a short guide to where your sweater starts."
      date="2026-11-14"
      meta="4 min read"
      locale="en-GB"
    />
    <ContentCard
      title="Winter delivery dates"
      href="/journal/winter-delivery"
      variant="surface"
      eyebrow="Update"
      excerpt="Order by 18 December for delivery in Iceland before Christmas."
      cue="Read the update"
    />
  </div>
</template>
```

| Prop      | Default   | What it does                                                                 |
| --------- | --------- | ---------------------------------------------------------------------------- |
| `title`   | required  | The heading, which is also the link text.                                    |
| `href`    | required  | Where the card links to.                                                     |
| `image`   | none      | The picture at the top. Without one, the card gets a filled background.      |
| `excerpt` | none      | A sentence or two about the content. Long text is cut off after three lines. |
| `date`    | none      | A date as `YYYY-MM-DD`. It is written out in the card's `locale`.            |
| `variant` | `'plain'` | `'plain'`, `'surface'` or `'outlined'`.                                      |

## FeatureCard

`FeatureCard` states one shop promise with an icon, such as free shipping or easy returns.

<div class="eldra-demo" style="display: grid; grid-template-columns: repeat(auto-fill, minmax(14rem, 1fr)); gap: 1.5rem">
  <FeatureCard :icon="IconTruck" title="Free shipping over 15.000 kr." body="Orders within Iceland arrive in two to four working days." />
  <FeatureCard :icon="IconRecycle" title="30-day returns" body="Send it back unworn and we refund you in full." href="/returns" variant="surface" />
  <FeatureCard :icon="IconLeaf" title="Pure Icelandic wool" body="Spun and knitted in Iceland, with no synthetic fibres." variant="outlined" />
</div>

```vue
<script setup lang="ts">
import { FeatureCard } from '@eldrajs/ui';
import { IconLeaf, IconRecycle, IconTruck } from '@tabler/icons-vue';
</script>

<template>
  <div
    style="display: grid; grid-template-columns: repeat(auto-fill, minmax(14rem, 1fr)); gap: 1.5rem"
  >
    <FeatureCard
      :icon="IconTruck"
      title="Free shipping over 15.000 kr."
      body="Orders within Iceland arrive in two to four working days."
    />
    <FeatureCard
      :icon="IconRecycle"
      title="30-day returns"
      body="Send it back unworn and we refund you in full."
      href="/returns"
      variant="surface"
    />
    <FeatureCard
      :icon="IconLeaf"
      title="Pure Icelandic wool"
      body="Spun and knitted in Iceland, with no synthetic fibres."
      variant="outlined"
    />
  </div>
</template>
```

| Prop      | Default      | What it does                                                           |
| --------- | ------------ | ---------------------------------------------------------------------- |
| `icon`    | required     | The icon in the tile. It is decorative: the title carries the meaning. |
| `title`   | required     | A short, concrete fact.                                                |
| `body`    | required     | One or two sentences that explain it.                                  |
| `href`    | none         | Makes the whole card a link, with a "Learn more" cue.                  |
| `cue`     | "Learn more" | The cue text on a linked card.                                         |
| `variant` | `'plain'`    | `'plain'`, `'surface'` or `'outlined'`.                                |

## Image

`Image` shows a picture in a fixed shape, so the page does not jump while it loads.

<div class="eldra-demo" style="display: grid; grid-template-columns: repeat(auto-fill, minmax(12rem, 1fr)); gap: 1.5rem">
  <Image :media="scarfPhoto" ratio="4x3" rounded="lg" />
  <Image :media="scarfPhoto" ratio="1x1" :focal="{ x: 50, y: 40 }" caption="Oatmeal scarf, 180 cm" />
  <Image :media="null" ratio="4x3" />
</div>

```vue
<script setup lang="ts">
import { Image } from '@eldrajs/ui';

const scarfPhoto = {
  src: '/images/scarf.jpg',
  alt: 'Oatmeal wool scarf on a wooden table',
  width: 800,
  height: 600,
};
</script>

<template>
  <div
    style="display: grid; grid-template-columns: repeat(auto-fill, minmax(12rem, 1fr)); gap: 1.5rem"
  >
    <Image :media="scarfPhoto" ratio="4x3" rounded="lg" />
    <Image
      :media="scarfPhoto"
      ratio="1x1"
      :focal="{ x: 50, y: 40 }"
      caption="Oatmeal scarf, 180 cm"
    />
    <Image :media="null" ratio="4x3" />
  </div>
</template>
```

| Prop         | Default     | What it does                                                                   |
| ------------ | ----------- | ------------------------------------------------------------------------------ |
| `media`      | none        | The picture: `src`, `alt`, `width`, `height`. Without it, a placeholder shows. |
| `alt`        | `media.alt` | What the picture shows, for people who cannot see it.                          |
| `ratio`      | `'4x3'`     | The frame's shape, such as `'1x1'`, `'16x9'` or `'auto'`.                      |
| `focal`      | centre      | The point to keep in view when the picture is cropped, in percent.             |
| `priority`   | `false`     | Loads the picture straight away. Use it for the first big picture on a page.   |
| `decorative` | `false`     | Hides a purely decorative picture from screen readers.                         |

::: tip
Every picture that means something needs alt text. Turn on `decorative` only for pictures that add nothing to the page's meaning.
:::

## Avatar, AvatarGroup

`Avatar` shows a person's photo, or their initials when there is no photo. `AvatarGroup` shows a few people in an overlapping row.

<div class="eldra-demo">
  <Avatar name="Guðrún Jónsdóttir" size="sm" />
  <Avatar name="Guðrún Jónsdóttir" size="md" />
  <Avatar name="Guðrún Jónsdóttir" size="lg" :decorative="false" />
  <AvatarGroup :people="makers" label="Our knitters" />
</div>

```vue
<script setup lang="ts">
import { Avatar, AvatarGroup } from '@eldrajs/ui';

const makers = [
  { name: 'Guðrún Jónsdóttir' },
  { name: 'Sigríður Ólafsdóttir' },
  { name: 'Anna Björk' },
  { name: 'Helga Stefánsdóttir' },
  { name: 'Þóra Magnúsdóttir' },
];
</script>

<template>
  <Avatar name="Guðrún Jónsdóttir" size="sm" />
  <Avatar name="Guðrún Jónsdóttir" size="md" />
  <Avatar name="Guðrún Jónsdóttir" size="lg" :decorative="false" />
  <AvatarGroup :people="makers" label="Our knitters" />
</template>
```

| Prop                   | Default  | What it does                                                                                       |
| ---------------------- | -------- | -------------------------------------------------------------------------------------------------- |
| `src`                  | none     | The photo, as a URL or a media object.                                                             |
| `name`                 | none     | The person's name. Used for the initials when there is no photo.                                   |
| `size`                 | `'md'`   | `'sm'`, `'md'`, `'lg'` or `'xl'`.                                                                  |
| `decorative`           | `true`   | Leave it on when the name is printed next to the avatar. Turn it off when the avatar stands alone. |
| `people` (AvatarGroup) | required | The people, each with a `name` and an optional `src`.                                              |
| `label` (AvatarGroup)  | required | What the group is, such as "Our knitters". Screen readers hear it before the names.                |

::: tip
A group shows at most three avatars. Everyone else is counted in a "+N" circle.
:::

## LogoItem

`LogoItem` shows one brand or stockist logo in a logo row. Without a logo file, it shows the name as text.

<div class="eldra-demo">
  <LogoItem name="Hekla Knitwear" />
  <LogoItem name="Reykjavík Wool Co." href="/stockists/reykjavik-wool" />
</div>

```vue
<script setup lang="ts">
import { LogoItem } from '@eldrajs/ui';
</script>

<template>
  <LogoItem name="Hekla Knitwear" />
  <LogoItem name="Reykjavík Wool Co." href="/stockists/reykjavik-wool" />
</template>
```

| Prop          | Default                                   | What it does                                                                          |
| ------------- | ----------------------------------------- | ------------------------------------------------------------------------------------- |
| `name`        | required                                  | The brand's name. It is the logo's alt text, or the text shown when there is no logo. |
| `logo`        | none                                      | The logo file, ideally an SVG or a transparent PNG.                                   |
| `href`        | none                                      | Makes the logo a link.                                                                |
| `linkContext` | "(stockist site)" on links to other sites | Extra words screen readers hear after the name.                                       |

## Icon, TablerIcon

`Icon` draws an icon component at one of the library's sizes. `TablerIcon` draws any Tabler icon by its name, which suits icons an editor picks in Studio.

<div class="eldra-demo">
  <Icon :icon="IconHeart" size="sm" />
  <Icon :icon="IconHeart" size="md" />
  <Icon :icon="IconHeart" size="lg" label="Saved to wishlist" />
  <TablerIcon name="shopping-cart" size="lg" />
  <TablerIcon name="truck-delivery" size="lg" />
  <TablerIcon name="heart-filled" size="xl" label="Favourite" />
</div>

```vue
<script setup lang="ts">
import { Icon, TablerIcon } from '@eldrajs/ui';
import { IconHeart } from '@tabler/icons-vue';
</script>

<template>
  <Icon :icon="IconHeart" size="sm" />
  <Icon :icon="IconHeart" size="md" />
  <Icon :icon="IconHeart" size="lg" label="Saved to wishlist" />
  <TablerIcon name="shopping-cart" size="lg" />
  <TablerIcon name="truck-delivery" size="lg" />
  <TablerIcon name="heart-filled" size="xl" label="Favourite" />
</template>
```

| Prop                       | Default  | What it does                                                                 |
| -------------------------- | -------- | ---------------------------------------------------------------------------- |
| `icon` (Icon)              | required | The icon component to draw.                                                  |
| `name` (TablerIcon)        | none     | A Tabler icon name in kebab case, such as `'shopping-cart'`.                 |
| `size`                     | `'md'`   | `'sm'`, `'md'`, `'lg'` or `'xl'`.                                            |
| `label`                    | none     | Names the icon for screen readers. Without it, the icon is hidden from them. |
| `strokeWidth` (TablerIcon) | `1.75`   | The line thickness, for a site that draws icons heavier or lighter.          |

::: tip
Give an icon a `label` only when it stands alone. An icon next to text that says the same thing should stay unlabelled.
:::

## EmptyState

`EmptyState` fills the space when there is nothing to show: an empty cart, a search with no results, or a list that failed to load.

<div class="eldra-demo" style="display: grid; grid-template-columns: repeat(auto-fill, minmax(15rem, 1fr)); gap: 1.5rem">
  <EmptyState title="Your cart is empty" text="Find something warm in the knitwear collection.">
    <template #actions>
      <Button variant="primary" href="/collections/knitwear" label="Shop knitwear" />
    </template>
  </EmptyState>
  <EmptyState variant="noResults" title="No results for “lopi”" text="Check the spelling or try a broader word." />
  <EmptyState variant="error" title="We could not load the products" text="Check your connection and try again." :retrying="retrying" @retry="onRetry" />
</div>

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { Button, EmptyState } from '@eldrajs/ui';

const retrying = ref(false);
function onRetry() {
  retrying.value = true;
  setTimeout(() => {
    retrying.value = false;
  }, 1500);
}
</script>

<template>
  <div
    style="display: grid; grid-template-columns: repeat(auto-fill, minmax(15rem, 1fr)); gap: 1.5rem"
  >
    <EmptyState title="Your cart is empty" text="Find something warm in the knitwear collection.">
      <template #actions>
        <Button variant="primary" href="/collections/knitwear" label="Shop knitwear" />
      </template>
    </EmptyState>
    <EmptyState
      variant="noResults"
      title="No results for “lopi”"
      text="Check the spelling or try a broader word."
    />
    <EmptyState
      variant="error"
      title="We could not load the products"
      text="Check your connection and try again."
      :retrying="retrying"
      @retry="onRetry"
    />
  </div>
</template>
```

| Prop       | Default     | What it does                                                                                |
| ---------- | ----------- | ------------------------------------------------------------------------------------------- |
| `title`    | required    | What happened, in a few words.                                                              |
| `text`     | none        | One or two sentences with the next step.                                                    |
| `variant`  | `'empty'`   | `'empty'`, `'noResults'` or `'error'`. Each has its own default icon.                       |
| `icon`     | per variant | Your own icon instead of the default one.                                                   |
| `retrying` | `false`     | Shows the "Try again" button as busy. The `error` variant emits `retry` when it is clicked. |
| `plain`    | `false`     | Drops the border and background, for use inside a drawer or card.                           |

::: tip
Always give the reader one next step: a button in the `actions` slot, or the built-in "Try again" on an error.
:::

## Skeleton

`Skeleton` draws grey shapes where content will appear, so the layout stays still while data loads.

<div class="eldra-demo" style="display: grid; grid-template-columns: repeat(auto-fill, minmax(12rem, 1fr)); gap: 1.5rem">
  <div>
    <Skeleton variant="media" ratio="4x5" />
    <Skeleton variant="title" />
    <Skeleton variant="text" :lines="2" />
  </div>
  <div style="display: flex; gap: 0.75rem; align-items: center">
    <Skeleton variant="circle" size="3rem" />
    <Skeleton variant="text" :lines="2" width="10rem" />
  </div>
  <Skeleton variant="btn" busy-label="Loading cart…" />
</div>

```vue
<script setup lang="ts">
import { Skeleton } from '@eldrajs/ui';
</script>

<template>
  <div
    style="display: grid; grid-template-columns: repeat(auto-fill, minmax(12rem, 1fr)); gap: 1.5rem"
  >
    <div>
      <Skeleton variant="media" ratio="4x5" />
      <Skeleton variant="title" />
      <Skeleton variant="text" :lines="2" />
    </div>
    <div style="display: flex; gap: 0.75rem; align-items: center">
      <Skeleton variant="circle" size="3rem" />
      <Skeleton variant="text" :lines="2" width="10rem" />
    </div>
    <Skeleton variant="btn" busy-label="Loading cart…" />
  </div>
</template>
```

| Prop        | Default    | What it does                                                       |
| ----------- | ---------- | ------------------------------------------------------------------ |
| `variant`   | `'text'`   | The shape: `text`, `title`, `circle`, `media`, `btn` or `box`.     |
| `lines`     | `1`        | How many lines a `text` skeleton draws.                            |
| `width`     | full width | Any CSS width, such as `'10rem'` or `'60%'`.                       |
| `ratio`     | `'4x5'`    | The shape of a `media` skeleton.                                   |
| `busyLabel` | none       | Tells screen readers what is loading, such as "Loading products…". |

::: tip
Skeletons are hidden from screen readers. Give one `busyLabel` to the area that is loading, not one to every shape.
:::

## Spinner

`Spinner` is a small turning circle for a short wait, such as adding an item to the cart.

<div class="eldra-demo">
  <Spinner />
  <Spinner label="Updating your cart" />
</div>

```vue
<script setup lang="ts">
import { Spinner } from '@eldrajs/ui';
</script>

<template>
  <Spinner />
  <Spinner label="Updating your cart" />
</template>
```

| Prop    | Default | What it does                                                                       |
| ------- | ------- | ---------------------------------------------------------------------------------- |
| `label` | none    | Names the spinner for screen readers. Without it, the spinner is hidden from them. |

::: tip
A button that is busy already has its own spinner: use `Button`'s `loading` prop instead of placing a `Spinner` in it.
:::

## ProgressBar

`ProgressBar` is a horizontal bar for how much of something is used or done, such as how close a cart is to free delivery.

<div class="eldra-demo">
  <div style="width: 100%; max-width: 22rem">
    <p style="margin: 0 0 0.5rem">10.000 of 15.000 kr. towards free delivery</p>
    <ProgressBar :value="10000" :max="15000" ariaLabel="Free delivery" value-text="10.000 of 15.000 kr." />
  </div>
</div>

```vue
<script setup lang="ts">
import { ProgressBar } from '@eldrajs/ui';
</script>

<template>
  <div style="width: 100%; max-width: 22rem">
    <p style="margin: 0 0 0.5rem">10.000 of 15.000 kr. towards free delivery</p>
    <ProgressBar
      :value="10000"
      :max="15000"
      ariaLabel="Free delivery"
      value-text="10.000 of 15.000 kr."
    />
  </div>
</template>
```

| Prop        | Default     | What it does                                                          |
| ----------- | ----------- | --------------------------------------------------------------------- |
| `value`     | required    | How much is used or done. The bar never goes past either end.         |
| `max`       | `100`       | The value that fills the bar.                                         |
| `ariaLabel` | required    | Names the bar for screen readers. It is never shown.                  |
| `valueText` | none        | Read aloud instead of a percentage.                                   |
| `tone`      | `'primary'` | The fill colour: `'primary'`, `'success'`, `'warning'` or `'danger'`. |

::: tip
The bar draws no text. Write the amount next to it, and say it there when something is wrong: colour alone is not enough.
:::
