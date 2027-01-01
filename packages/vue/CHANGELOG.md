# @eldrajs/vue changelog

Hand-maintained: every change a consumer can see gets a line under Unreleased in the same change.
Release-please writes the generated notes from commit messages and does not replace this.

## Unreleased

- **`RichText` draws captions, credits and the name under a quote (WS-2672)**: a `figure` around an image that has one, a `cite` in the quote. A document without them is drawn as before.
- `RichText`'s `resolvePrice` may answer `{ text, attrs }` (`@eldrajs/rich-text`'s `PriceText`, WS-1943): the text is written, and one marked `hidden` is left out with its paragraph.
- `RichText` takes `resolvePrice` (WS-1474): a rich-text `price` node is written with it, and a paragraph holding one it cannot write is left out.
- `EldraImage` uses the `width` and `height` the API gives an image (contract 4.14.0): the `srcset`
  stops at the original's width, or ends with the original itself when it is wider than `full`
  (2560 px), and the `<img>` gets `width`/`height` attributes with the image's own proportions, so
  the space is reserved before it loads. The `width`, `height`, `aspectRatio` and `originalWidth`
  props still win.
- `EldraImage`: an `<img>` with a `srcset` over the media host's variants, a required `sizes` and
  `alt`, and `width`/`height` from `aspectRatio`. Lazy by default. A source outside `http`, `https`,
  `data:image/` and relative paths renders nothing, as in `RichText`.
- Images inside `RichText` that are Eldra media assets get a `srcset` with `sizes="100vw"`; other
  images render as before.
- Depends on `@eldrajs/sdk` for the image helpers.

## 0.1.0 — 2026-09-15

- First release, moved out of `@eldra-is/vue-ui-components` (`RichText`, `TextRenderer`,
  `RenderNode`, the default node and mark components). The props and override semantics are
  unchanged; the types now come from `@eldrajs/rich-text`, so TipTap is not needed to typecheck.
- Links drop an href that is not `http`, `https`, `mailto`, `tel` or relative; images render only
  for an `http`, `https`, `data:image/` or relative source; an embed renders only from a host on
  `EMBED_SOURCE_HOSTS`. The previous renderer passed all three through as written.
- `scrollTransitions` still hands off to a `reveal` directive the host app registered and does
  nothing otherwise; the value's type is declared here rather than imported from a motion library.
- The script-embed loading placeholder is a plain `[data-embed-placeholder]` element instead of the
  UI library's skeleton; a failed script embed shows a link to the original.
