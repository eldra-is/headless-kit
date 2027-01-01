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

- **Add one:** make `templates/<id>/` with `template.json`, `picture.webp` (WebP, 640 by 800, at most 60 KB: the top of the front page) and a
  `README.md`. Northwind's is the example; `source` names the theme it is made from. Nothing else
  lists it.
- **Change one:** raise `version` and write `notes`, in both languages, for the merchants on it. A
  change to the theme alone reaches no site until then. A patch is a fix: it is refused when it changes
  what a site's content is stored against, or one pixel of a page. Anything a merchant could see as a
  change is a minor version.
- **Withdraw a version:** add it to `withdrawn` in its `template.json`
  (`"withdrawn": ["1.0.1"]`), and keep it there; taking it out offers the version again.
- **Take a template away:** remove its folder. Its versions leave the list, and their tags stay.
- **Try it:** `pnpm build && pnpm template-smoke` packs every template from the working copy and builds
  it. `node scripts/publish-templates.mjs --local --remote <a local bare repository>` publishes there.

A version names exact versions of the kit's packages, so it waits until everything it uses of them is
released: the release pull request's merge then publishes it.
