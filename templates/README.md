# Site templates

The templates [Eldra](https://eldra.is) offers when a website is made in Studio, one folder for each.
Eldra builds the sites on a template and keeps them up to date. To make a theme of your own from one,
run `eldra-theme init my-site --template <id>` from
[`@eldrajs/theme-cli`](../packages/theme-cli/README.md#eldra-theme-init---template).

A template has a version, `version` in its `template.json`. When a version that is not published yet
reaches `main`, it is built and published: a commit of its own with the tag
`site-template/<id>/<version>`, listed in `templates.json` on the branch
[`site-templates`](https://github.com/eldra-is/headless-kit/tree/site-templates). It never changes after
that. A patch reaches every site on the template by itself; a minor or major version is offered to
them.

- **Add one:** `pnpm new-theme <id>` (`--no-shop` for a site that sells nothing) makes
  `templates/<id>/` and the theme it is made from, `examples/theme-<id>`; nothing else lists either.
  [Themes of this repository](../docs/starter-kit.md#themes-of-this-repository) says what to do then.
  `template.json` describes it to merchants, in both languages; `features` names `ECOMMERCE` exactly
  when the theme has a shop; `picture.webp` is the top of the front page, a WebP of
  640 by 800 and at most 60 KB. A theme with [looks](../docs/themes/looks.md) has one more picture for each,
  `picture-<look>.webp`, listed in `looks`: `pnpm template-pictures <id>` draws them all. Its first version is published
  when it reaches `main`, and `ready` stays `false` until merchants may choose it.
- **Change one:** raise `version` and write `notes`, in both languages, for the merchants on it. A
  change to the theme alone reaches no site until then. A patch is a fix: it is refused when it changes
  what a site's content is stored against, which looks there are or which is the default, or one pixel
  of a page in any look. A look's name and description may change, and so may a value that draws nothing
  differently. Anything a merchant could see as a change is a minor version.
- **Withdraw a version:** add it to `withdrawn` in its `template.json`
  (`"withdrawn": ["1.0.1"]`), and keep it there; taking it out offers the version again.
- **Take a template away:** remove its folder. Its versions leave the list, and their tags stay.
- **Demo data** is optional: `demo/`, in the form [Northwind's README](northwind/README.md) gives. A
  template without a shop has no `products`, and its `images` are the pictures its pages show.
- **Try it:** `pnpm build && pnpm template-smoke --only <id>` packs the template from the working copy and
  builds it, as Eldra does; without `--only` it takes every one. The proof is the front page and every
  page the theme starts a site with, and a product page when it needs a shop.
  `node scripts/publish-templates.mjs --local --remote <a local bare repository>` publishes there.

A version names exact versions of the kit's packages, so it waits until everything it uses of them is
released: the release pull request's merge then publishes it.
