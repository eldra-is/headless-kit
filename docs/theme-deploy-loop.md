# The deploy loop

::: tip Building from GitHub
A site whose GitHub repository is connected in Studio is built and deployed by Eldra, on each push
or release and each publish. This page is the other route: building and deploying it yourself.
See [Deploy and go live](themes/deploy.md).
:::

From `eldra-theme init` to a site a Studio author can edit, a theme goes through the same five
steps whether it is your first deploy or your hundredth: run it locally against a real
organisation, `validate`, `generate`, `deploy`, then let a publish in Studio trigger the next
rebuild on its own. This page is the loop; [Themes](theme-reference.md) is the reference for what each piece
is, and [Starter kit conventions](starter-kit.md) is the worked example underneath it.

## 1. Create and run locally

```sh
eldra-theme init my-site
cd my-site
pnpm install
ELDRA_GATEWAY_URL=https://web-gateway.example.com ELDRA_ORG_ID=<org-id> pnpm dev
```

`init` copies the starter (`examples/starter-nuxt`) into the target directory with the package
versions the CLI was released with, a `.gitignore`, and a `pnpm-workspace.yaml` (the install scripts
pnpm may run, and fixed versions of a few build tools) — everything it copies is source you own from
day one, apart from `@eldrajs/ui`, which stays an ordinary versioned dependency. `ELDRA_GATEWAY_URL`
is your organisation's public web-gateway origin and `ELDRA_ORG_ID` its id; without them `pnpm dev`
still runs, but every commerce block, and the build-time platform reads below, have nothing to read
from. An organisation with several websites also needs `ELDRA_SITE_ID`, the id of the site this
theme builds: the gateway refuses a page, route-template or site-settings read that names no site
there (`400 CMS_SITE_REQUIRED` / `SITE_REQUIRED`). Eldra's own builds set it; with one site it can
be left out.

`pnpm dev` runs `nuxi dev` against the Vite plugin's live scan: editing a `block.json`, a
`mock.json`, `tokens.json`, `i18n/*.json` or `package.json` triggers `handleHotUpdate` and the
affected `virtual:eldra/*` modules reload without a full restart.

### Start from a site template

```sh
eldra-theme init my-site --template northwind          # its newest version
eldra-theme init my-site --template northwind@1.0.0    # the version a site is on
```

A website made in Studio from one of Eldra's templates has no code of its own: Eldra builds it and
keeps it up to date. This is how such a shop goes on with its own code. You get the project Eldra
builds, of the version you name.

- **Keep the theme id.** The theme has the template's id (`northwind`), and the shop's blocks and
  their content are filed under it. With another id the site is a different theme, and the content is
  not found. `--theme-id` is for a new site that only starts from the template's look.
- **Take the version the site is on**, so the first deploy of your own copy changes nothing. The
  project has the template's `.eldra/manifest.json`; commit it, as `validate` and the next build read
  it to see what you changed in a block (see [Block field migrations](theme-field-migrations.md)).
- **Eldra's fixes stop.** From then on you update the `@eldrajs/*` packages and the blocks yourself.
- The starter's tests, Storybook and deploy pipelines are not in it. Take those you want from
  `examples/starter-nuxt`.

## 2. Validate

```sh
pnpm validate     # eldra-theme validate
```

`validate` runs the same scan and field-schema check a build runs, with no gateway required — the
pass/fail your CI should gate a pull request on before it ever reaches a deploy. It checks `blocks/`
against `block.json`'s own rules (field types, `relation`'s required target, `showWhen`'s sibling
rules, slot ids and allowlists, seed and migration shape — see [Starter kit
conventions](starter-kit.md#3-the-block-contract) for what each of those means) and, with local
history available (`.eldra/manifest.json` committed from a previous scan), the version-bump rules in
[Block field migrations](theme-field-migrations.md).

Add `--remote --gateway-url <url> --org-id <id>` to check field types against that organisation's
**live** field-type registry instead of the CLI's bundled list — useful once a platform ships a
field type newer than your installed `@eldrajs/theme-cli`. A remote check that cannot reach the
gateway falls back to the bundled list with a warning rather than failing closed.

## 3. Generate, against the platform's environment

```sh
pnpm generate     # nuxi generate — real static build
```

The generate step may carry `ELDRA_BUILD_TOKEN`, a read-only **build token** (`eldra_bld_…`).
Create one in Studio under Settings → API & tracking → Build tokens (they are per organisation) and
store it as the `ELDRA_BUILD_TOKEN` CI secret. The build sends it only from the server-side
prerender, in an `X-Eldra-Build-Token` header, and the gateway then gives the build its own
rate-limit budget instead of counting its hundreds of requests against the machine's IP, which a CI
runner or office network shares with real visitors. It is stored in no runtime config and reaches
no build output (browser bundle, server bundle, HTML or `_payload.json`). Without it a build counts
against its machine's IP like any visitor.

Do **not** give the build the site deploy token. The deploy token can publish a site, and the
build runs every npm dependency's code (install scripts, `nuxi generate`) as the same user as the
job, so no per-command environment trick keeps it out of reach; only a separate job does. The
starter's pipelines therefore split into a **build job** (checkout, install, `nuxi generate`, with
`ELDRA_BUILD_TOKEN`, uploading `.output/public` as an artifact) and a **deploy job** (downloads the
artifact and runs `eldra-theme deploy` with `ELDRA_DEPLOY_TOKEN`). The deploy job installs none of
the project's dependencies: it runs the pinned CLI (`npx @eldrajs/theme-cli@<version> deploy`, with
install scripts disabled) against the artifact. Where the deploy token lives:

- GitHub Actions: repository secrets, referenced only in the `deploy` job's step `env`.
- GitLab CI: a masked, protected CI/CD variable scoped to the `production` environment; the deploy
  job declares `environment: production`, so the build job never receives it.
- Bitbucket Pipelines: a deployment variable of the Production environment (not a repository
  variable); the deploy step declares `deployment: production`.

Headless / SDK use: a theme's own client can pass the same build token as `buildToken` to
`createEldraClient`, from server-side code only (never a browser bundle or public config). Mind
the SSR caveat: a server that sends it on every visitor request makes all of that traffic share
the organisation's build budget, so use it for builds and prerenders, not for live SSR.

This is where the build-time platform reads happen: commerce settings, content locales,
theme-message overrides and resolved design tokens, each read once, in parallel, and each
independently fail-soft (see [How a theme meets the page builder](../CLAUDE.md#build-time-platform-reads)
in this repository's own agent context, or `@eldrajs/theme-nuxt`'s module directly). A generate run
with the wrong `ELDRA_ORG_ID` still succeeds — it just builds against the wrong organisation's
content, locales and overrides, which is the thing to check first when a build "looks right" but
reads like the wrong store.

A **deploy build is a production build**, and production is the default: set `ELDRA_SITE_URL` (the
public origin, `https://shop.example`) on the generate step. The starter's GitHub workflow, GitLab
job and Bitbucket pipeline already do (`ELDRA_SITE_URL` is a repository variable). Only
`ELDRA_BUILD_TARGET=preview` makes a build `noindex` with no canonical or `og:url`; `nuxi dev` is
always a preview. A local `nuxi generate` (or `nuxi build` with `nuxi preview`) is production too unless you set `ELDRA_BUILD_TARGET=preview`; the analytics tracker never loads on `localhost` or the `*.previews.eldra.dev` host either way. See [Page titles and SEO](theme-seo.md#which-builds-are-indexed). The platform's resolved site name is used first; `app.head.title` is only the fallback, and a site with neither
gets bare page titles.

**Deploy prerequisite.** A pipeline needs `ELDRA_SITE_URL` when the production URL set in Studio is
not the origin that deploy serves. `ELDRA_SITE_URL` wins over that production URL, so once the
site's own domain is connected in Studio (which sets the production URL and rebuilds the site),
remove the variable, or the canonical, hreflang and sitemap keep the old origin. Without an absolute origin the home page's `Organization`/`WebSite`
markup and every canonical are omitted. A build is production unless `ELDRA_BUILD_TARGET=preview`;
a preview build is `noindex`, writes no JSON-LD (structured data follows `noindex`), loads no
analytics tracker, and writes `robots.txt` `Disallow: /`. The platform's CI trigger passes only
`ELDRA_TRIGGER_DEPLOYMENT_ID`, so the variables belong in your pipeline file (the starter's GitHub,
GitLab and Bitbucket files carry `ELDRA_SITE_URL`). The preview host is kept out of indexes by site-deploy-worker's preview
router at the edge (`withNoIndex` and `PREVIEW_ROBOTS_TXT` in `src/preview-router.ts`), not by the
build target
([details](theme-seo.md#the-preview-host-is-protected-by-the-edge-router)).

The same two variables decide `robots.txt` and `sitemap.xml`: a preview build writes `Disallow: /`
and no sitemap, a production build writes both from the prerendered routes. Without an absolute
site URL (`ELDRA_SITE_URL`, else the production URL set on the site in Studio) a production build
writes neither and prints one line. A `public/robots.txt` or `public/sitemap.xml` in the theme is
kept and the generated one skipped. See [sitemap.xml, robots.txt and
hreflang](theme-seo.md#sitemapxml-robotstxt-and-hreflang).

`nuxi generate` writes the manifest the scan produced to `.eldra/manifest.json` inside the build
output — `eldra-theme deploy` reads that exact file, not a fresh scan, so what you deploy is what
you generated, byte for byte.

`eldra-theme manifest` writes the same manifest without generating — no Vite build, no gateway
call, about half a second on the starter — for a first build that must have the theme's schemas
and starting pages installed before the generate reads them
(`examples/starter-nuxt/test/manifestDryRun.spec.ts` pins it byte for byte against the generate's).

## 4. Deploy

```sh
ELDRA_API_URL=https://api.studio.example.com \
ELDRA_DEPLOY_TOKEN=<site-token> pnpm exec eldra-theme deploy
```

`deploy` tars the build output (`.output/public` or `dist`, or `--dir`), uploads it with the
manifest as a multipart `POST` to the Studio API, then polls the resulting deployment until it
reaches a terminal status. It refuses to pack a symlink, a Cloudflare Pages Function/Worker bundle,
more than 20,000 files or a file over 25 MiB before it ever uploads anything, and refuses an empty
token or a missing build output with a message naming the fix.

### Reading the report

A successful upload (HTTP 202) prints the block sync counts immediately, then every line below, in
order, before the status-polling loop starts:

```
deployment <id> accepted — blocks +2 ~5 -0
warning: <any sync warning the platform reported>
retired hero.subtitle → subtitle__v1 (type-changed, 12 entries) — previous content is read-only in Studio
converted navigation.menuLinks → links (6 entries, 2 links kept their URL)
warning: dropped 1 "category" row from navigation.links — the field does not offer that kind
status: PROCESSING
status: SUCCESS
```

- **`blocks +N ~N -N`** — created, updated and removed CMS schemas, from the manifest diff ingest
  computed against the organisation's installed schemas.
- **`retired <block>.<field> → <field>__v<N> (<reason>, <count> entries)`** — a field whose `type`,
  `localized` flag or storage shape changed, or that was dropped outright, moved its previous
  content to a new, read-only field id rather than discarding it. `reason` is one of
  `type-changed`, `localization-changed`, `shape-changed` or `removed`; see [Block field
  migrations](theme-field-migrations.md#type-changes-and-removed-fields) for what triggers each one
  and how to avoid an unwanted retirement. Nothing in a deployed theme should read a retired field —
  the content is kept for Studio's history view, not for the storefront.
- **`converted <block>.<from> → <field> (<N> entries[, <N> links kept their URL])`** — the
  counterpart: a field's previous content was rewritten into a new field's shape rather than
  retired, most commonly an old hand-rolled link/navigation shape converting into the platform's
  `link` field type. The two counts are different units — `entries` is the number of entries/variant
  units rewritten, "kept their URL" counts individual link rows that named no catalog or CMS
  destination and were stored as a plain URL instead.
- **`warning: dropped <N> "<kind>" rows from <block>.<field> — <reason>`** — one line per group of
  rows a conversion could not carry forward, naming the kind of row and why (today: "the field does
  not offer that kind", when the destination field's `metadata.kinds` does not include what the old
  data named). These rows are gone, not retired — check them against your `block.json`'s `link`
  field `metadata` if the count is non-zero and unexpected.
- **`status: <STATE>`** — `PROCESSING` while the platform builds from the uploaded artifact,
  terminating in `SUCCESS`, `FAILED` or `CANCELED`. A non-success terminal status fails the command
  with whatever log excerpt the platform attached.

### When the manifest is rejected

A deploy can fail before a deployment ever starts, with a message naming the reason:

- **`manifest rejected by ingest — run eldra-theme validate locally`** — the platform's own ingest
  refused the manifest for a reason your local `validate` should also catch (an unknown field type,
  a malformed seed, a relation naming no target); run `validate` and fix what it reports before
  retrying.
- **`theme content compatibility requires confirmation`**, followed by one
  `<block>.<field>: <reason>` line per populated location — a version bump whose retirement would touch content that
  already exists in drafts or published entries. This is the same signal `validate`'s advisory local
  history gives you ahead of time when `.eldra/manifest.json` is committed; see [Block field
  migrations](theme-field-migrations.md#type-changes-and-removed-fields).
- **`manifest exceeds the 2 MiB limit`** — reduce block metadata and mock content (most often an
  oversized `mock.json`), then rebuild and redeploy.
- **`token invalid or revoked`** — generate a fresh deploy token in Studio (Content → Theme and source, the Deploy token card). A rejected build token is replaced under Settings → API & tracking → Build tokens; a token is site-scoped and revocable independently of any other credential.
- **`deploy rate limit hit`** — wait and retry; this is a platform-side throttle, not a build defect.

### Redirects

`nuxi generate` also reads the site's redirect rules (`GET /site/v1/redirects`, managed in Studio)
and writes them into the static output's `_redirects`: the platform's rules first, between
`# BEGIN/END eldra platform redirects` markers, then the theme's own `public/_redirects` (minus any rule matching the manifest path, see below).
A rule with `applyToLocales` is expanded here into one rule per prefixed locale (the unprefixed
rule is the default locale), exact rules before wildcards (longest first). Cloudflare Pages allows
2,000 static and 100 wildcard rules per site; the theme's own count first, the locale expansion
counts, and anything over a cap is dropped with one warning. The read is fail-soft (one warning,
and the theme's own `_redirects` ships as it is, apart from that drop).

A rule, the platform's or the theme's, whose source would match `/.eldra/manifest.json` (a catch-all
such as `/* /index.html 200`, `/.eldra/*`, `/:a/:b`) is dropped with one warning naming it: the
deploy validator rejects any artifact whose `_redirects` matches the manifest path, so one such
line would fail every deploy. The match is the validator's: `*` matches anything, `:name` one segment.

## 5. Publish-triggered rebuilds

Everything above is what your CI pipeline runs on every push. The loop closes the other way too:
when a Studio author publishes a page, a reusable component, a design-token override or a
theme-text override, the platform schedules a rebuild of the same kind — it dispatches your CI the
same way a manual trigger would, your pipeline runs `nuxi generate` against the now-current platform
state and `eldra-theme deploy`s the result, and the author's change reaches the live site with no
one pushing a commit. Design-token and theme-message overrides are coalesced per site on a short
window so a run of edits causes one rebuild rather than one per keystroke; a product price or
availability change behaves the same way (see [Starter kit
conventions](starter-kit.md#3-the-block-contract) — "You do not rebuild the site to make a price
correct").

Wiring that dispatch is a one-time setup per site, documented with worked examples for GitHub
Actions, GitLab CI and Bitbucket Pipelines in [the starter's own
README](../examples/starter-nuxt/README.md#wiring-rebuilds): a pipeline that checks out the theme,
builds with `nuxi generate` and, in a separate job that alone holds the deploy token, runs
`eldra-theme deploy` with the four environment values above, triggered
either by your own push or by the platform's dispatch. A triggered rebuild passes
`ELDRA_TRIGGER_DEPLOYMENT_ID`, which `deploy` forwards as `triggerDeploymentId` so the platform
completes the deployment it already created rather than opening a duplicate.

## Reference

- [Themes](theme-reference.md) — the package map, the framework-free rule, route resolution, locale-prefixed
  routing.
- [Starter kit conventions](starter-kit.md) — the block contract in full, Storybook and generated
  previews, testing and accessibility gates.
- [Block field migrations](theme-field-migrations.md) — the version-bump rules behind "retired" and
  "theme content compatibility requires confirmation".
- [Design tokens](theme-design-tokens.md) and [Theme texts](theme-texts.md) — what Studio can
  override and how an override reaches a deployed (not just previewed) site.
- [Page titles and SEO metadata](theme-seo.md) — `useEldraSeo`, the title patterns and which builds are
  indexed.
- `packages/theme-cli/README.md` — the CLI's own command summary.
