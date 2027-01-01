# Two looks in one theme

A theme can appear in more than one way: bold and calm, for example. A merchant picks a **look** when
the website is made and can change it later, as often as they like. This guide shows how to give your
theme a second one.

A look changes sizes, spacing, panel colours and where the header sits. It never changes the pages, the
blocks, the content or the order things are read in. That is why switching loses nothing.

Two looks is the rule, because you test and keep up each one. Four is the most a theme may have.

## The two files

**`looks.json`**, at the theme root beside `tokens.json`, says which looks there are:

```json
{
  "default": "bold",
  "looks": [
    {
      "id": "bold",
      "name": { "is-IS": "Djarft", "en-US": "Bold" },
      "description": {
        "is-IS": "Stórar myndir og dökkir fletir.",
        "en-US": "Large pictures and dark panels."
      }
    },
    {
      "id": "calm",
      "name": { "is-IS": "Rólegt", "en-US": "Calm" },
      "description": {
        "is-IS": "Ljóst, með meira lofti.",
        "en-US": "Light, with more air."
      },
      "tokens": { "colors": { "primary": "#dbe4ee" } }
    }
  ]
}
```

**`app/assets/looks/calm.css`** is everything else the look changes. Import it last in
`app/assets/main.css`'s list of imports:

```css
@import './looks/calm.css';
```

Every rule in it starts with `html` and the look's own attribute, which is there in every page. With `html`
in front it wins over the `:root` rules of `main.css`, which come after the import:

```css
html[data-eldra-look='calm'] {
  --hero-title-size: 4rem;
  --section-space: 4.5rem;
  --panel: var(--eldra-color-surface);
  --panel-text: var(--eldra-color-text);
}

html[data-eldra-look='calm'] .site-header {
  position: static;
}
```

The default look needs no stylesheet: it is what `main.css` and `tokens.json` already say.

| In `looks.json`          | Rule                                                                                  |
| ------------------------ | ------------------------------------------------------------------------------------- |
| `default`                | The look of a site whose merchant never chose. One of the ids.                        |
| `id`                     | Lower-case letters, digits and hyphens, at most 31. It is stored with sites: keep it. |
| `name`, `description`    | One line, at most 30 and 120 characters, in the languages merchants read.             |
| `tokens`                 | Only on a look that is not the default, and only ids `tokens.json` has.               |
| `tokens.containers.<id>` | The whole container: `maxWidth` and `gutter`.                                         |
| `tokens.containers.full` | As above, and its `maxWidth` stays `none`; only its gutter may differ.                |

`eldra-theme validate` and every build check them.

## Where a value goes

- **A colour or a container width** goes in `looks.json`, under `tokens`. The order is the theme's value,
  then the look's, then the merchant's own. So a colour the merchant chose stays when they change the
  look. A colour written in the stylesheet instead would win over theirs, so use
  variables there, `var(--eldra-color-surface)`, and no colour as a fallback either.
- **Everything else** goes in the stylesheet: type sizes, spacing, columns, the header's place, which of the
  theme's colours a panel uses.

::: tip Name what differs
The less a look's stylesheet repeats of your blocks, the less there is to keep up. Give a value that
differs a variable of its own (`--hero-title-size`) in the block, set it in `main.css`, and let the look
set it again.
:::

## Keep the markup the same

Write no `v-if` on the look. Every word and picture is in the page in every look, in the same order, so
don't reorder with CSS (`order`, `row-reverse`) either: a keyboard and a screen reader would go one way and
the eye another. Move what a look draws in another place only when it still reads in order.

For the few things CSS can't do, such as how many cards a carousel moves at a time, there is
`useEldraLook()`:

```vue
<script setup lang="ts">
import { computed } from 'vue';
import { useEldraLook } from '@eldrajs/theme-vue';

const look = useEldraLook();
const cardsPerMove = computed(() => (look.value === 'calm' ? 4 : 1));
</script>
```

It is `null` in a theme without looks. Never read `data-eldra-look` from a script.

## See it

- **Storybook** has a **Look** switch in its toolbar.
- **`ELDRA_LOOK=calm pnpm dev`** draws a site with no platform behind it in that look. So does a
  `nuxi generate` without credentials, and the module option `eldra.look`. A site with a saved design
  always has the look saved with it.
- **Studio's page builder** switches the preview at once.

The look is written into each page when the site is built, so nothing flashes and no script runs for it. A
change of look reaches the live site with the next rebuild, like a change of colour.

Contrast, narrow screens and large text break in one look at a time. Test each of them in every look. For the
themes in the kit's own repository `pnpm check-themes <id>` does it: see
[Starter kit](../starter-kit.md#a-theme-with-two-looks). No tool measures the contrast of text over a picture:
look at it yourself, in each look.

## More

- [Styling and texts](styling.md): tokens, variables and the kit's components.
- [Design tokens](../theme-design-tokens.md#looks): how a look reaches a build and a preview.
