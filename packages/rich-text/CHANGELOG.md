# @eldrajs/rich-text changelog

Hand-maintained: every change a consumer can see gets a line under Unreleased in the same change.
Release-please writes the generated notes from commit messages and does not replace this.

## Unreleased

- **Captions, credits and the name under a quote (WS-2672).** `toHtml` draws an image with a `caption` or `credit` in a `figure`, and a `blockquote` with an `attribution` with its `cite`. A document without them gives the HTML it always did. `asideText` reads one for an override of your own.
- A price resolver may answer `{ text, attrs }` (`PriceText`, WS-1943), the shape a theme whose pages a site router writes in the visitor's currency gives `@eldrajs/theme-vue`. `toHtml` and `resolvePrices` write the text alone (a price here has no element of its own), and leave out one whose `attrs` hold `hidden` like one they cannot write.
- **`price` nodes (WS-1474).** An inline `price` node holds a price token: `{ id, amounts }` (minor units per currency) or `{ setting }`. `toHtml(doc, { resolvePrice })` writes it as text with its marks, and leaves out the paragraph or heading holding one it cannot write; `resolvePrices(content, resolve)` does the same to a document. Without `resolvePrice` every such paragraph is left out, never a raw token.
- Tree-shakes: importing only `safeImageSrc` (or another URL helper) no longer bundles the HTML
  renderer and the embed host list, 4.3 kB down to 235 B minified. No behaviour change.

## 0.1.0 — 2026-09-15

- First release, moved out of `@eldra-is/vue-ui-components`. The document types are declared here
  (`RichTextDocument`, `RichTextNode`, `RichTextMark`), so nothing needs TipTap or Vue to typecheck.
- `toHtml(document, { nodes, marks })`: an escaping HTML serialiser with the same override
  semantics as the Vue renderer — string tag, styled tag, `null` for children only, or a function.
- Link and image URLs are limited to safe schemes (`safeHref`, `safeImageSrc`); `textStyle`
  colours must be a colour (`safeCssColor`); an embed renders only from a source on
  `EMBED_SOURCE_HOSTS` (`isTrustedEmbedSource`). Script-mode embeds become a link card in HTML.
- Embed normalisation moved here unchanged (`normalizeEmbedInput`, `extractSupportedEmbedUrl`).
- Text helpers moved here unchanged (`extractTipTapText`, `renderTipTapText`,
  `truncateTipTapText`, `normalizeTipTapText`).
