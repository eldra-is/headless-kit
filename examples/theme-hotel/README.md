# Hótel Nónfell

The theme of the site template `hotel` (`templates/hotel`), without a shop.
How a theme of this repository is made, and what it shares with the others, is in
[`docs/starter-kit.md`](../../docs/starter-kit.md#themes-of-this-repository).

- **Rooms.** A room is a page with the `room` block. The blocks `rooms`, `room-compare` and
  `other-rooms` read those pages in the order of their `position` field, and say nothing until one is
  published. `nearby` reads `places` the same way, and `stay-facts` the one block whose source is its
  own.
- **A new site.** Hótel Nónfell is made up, and is only in the samples of `pages/` and the previews.
  What a new site starts with is `app/newSite.ts`: neutral words in Icelandic and English, and no
  pictures. An empty picture is drawn (`app/components/EmptyPicture.vue`).
- **Breakpoints.** `@mid:` and `@big:` (`app/assets/main.css`) follow the width of the block.
- **Pictures** in `public/images` are CC0; their sources are in
  [`CREDITS.md`](public/images/CREDITS.md). The fonts' licences are beside them.
