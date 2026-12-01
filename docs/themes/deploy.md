# Deploy and go live

You build your theme into a static site and upload it with `eldra-theme deploy`. Eldra hosts it.
After that, every time a merchant publishes, Eldra asks your CI to build and deploy again.

## Deploy by hand

### 1. Validate

```bash
pnpm validate
```

Fix everything it reports first. A deploy runs the same check and refuses a theme that fails it.

### 2. Build

```bash
ELDRA_GATEWAY_URL=https://web-gateway.example.com \
ELDRA_ORG_ID=<org-id> \
ELDRA_SITE_URL=https://shop.example \
ELDRA_BUILD_TOKEN=<build-token> \
pnpm generate
```

The build reads every published page and product and writes them as static files to
`.output/public`. Next to them it writes `.eldra/manifest.json`, the list of your blocks and their
fields.

- `ELDRA_SITE_URL` is the site's public address. Canonical links, share links and the sitemap need
  it.
- `ELDRA_BUILD_TOKEN` is optional and read-only. With it, the build gets its own request budget
  instead of sharing your network's with real visitors. Create one in Studio under
  **Settings → Developers → Build tokens**.
- Add `ELDRA_SITE_ID` when the organisation has more than one website.

::: warning Check the org id
A build with the wrong `ELDRA_ORG_ID` still succeeds. It just builds another organisation's
content. If a build looks right but reads like the wrong store, check this first.
:::

More: [Generate](../theme-deploy-loop.md#3-generate-against-the-platforms-environment)

### 3. Get a deploy token

In Studio, go to **Settings → Site → Deploy token** and create one. It belongs to one site and you
can revoke it at any time.

The deploy token can publish your site. Keep it in your CI's secret store, never in the
repository.

### 4. Deploy

```bash
ELDRA_API_URL=https://api.studio.example.com \
ELDRA_DEPLOY_TOKEN=<deploy-token> \
pnpm exec eldra-theme deploy
```

`ELDRA_API_URL` is your Studio API address. You can pass both values as flags instead:
`--api <url>` and `--token <token>`.

`deploy` looks for your build in `.output/public`, then `dist`. Use `--dir <path>` for anywhere
else. It uploads the site with its manifest, then waits until Eldra has finished.

## What the output means

```
deployment <id> accepted — blocks +2 ~5 -0
status: PROCESSING
status: SUCCESS
deployed: https://<your-preview-url>
```

- `blocks +2 ~5 -0`: two blocks are new in Studio, five changed, none removed.
- `status:` lines: Eldra is publishing your upload. It ends in `SUCCESS`, `FAILED` or `CANCELED`.
  Anything but `SUCCESS` fails the command and prints the log Eldra sent.
- `deployed:`: the address where you can see the result, or the deployment id when there is none.

You may also see `retired` or `converted` lines. They mean a block field changed shape, and
Eldra kept or moved the content merchants had written in it.

When a deploy is refused, the message says why. The common ones:

- `manifest rejected by ingest — run eldra-theme validate locally`: run `pnpm validate` and fix
  what it reports.
- `theme content compatibility requires confirmation`: a field change would affect content that
  already exists. See [Block field migrations](../theme-field-migrations.md).
- `token invalid or revoked`: create a new deploy token in Studio.
- `deploy rate limit hit`: wait a moment and try again.

More: [Reading the report](../theme-deploy-loop.md#reading-the-report)

## Rebuild when merchants publish

A merchant publishes a page, a header, a colour change or a text change. Eldra then starts your CI
pipeline, which builds and deploys the site again. The change goes live with no developer
involved.

You set this up once per site:

1. Put the deploy pipeline in your repository. The starter's is below.
2. In Studio, open the site's **Rebuild on publish** setting. Pick your CI provider and give it the
   trigger address and a token that may start the pipeline.

For GitHub, the address is `https://api.github.com/repos/<owner>/<repo>/dispatches`.

A rebuild passes `ELDRA_TRIGGER_DEPLOYMENT_ID` to your pipeline. `deploy` reads it, so Eldra
completes the deployment it already opened instead of making a second one.

More: [Publish-triggered rebuilds](../theme-deploy-loop.md#5-publish-triggered-rebuilds)

## Run it in CI

The starter ships this GitHub Actions workflow as `.github/workflows/eldra-deploy.yml`. It runs on
every push to `main` and on every rebuild Eldra asks for.

```yaml
name: eldra-deploy
on:
  push:
    branches: [main]
  repository_dispatch:
    types: [eldra.rebuild]
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
      - uses: actions/setup-node@v4
        with: { node-version: 20, cache: pnpm }
      - run: pnpm install --frozen-lockfile
      - run: pnpm exec nuxi generate
        env:
          ELDRA_GATEWAY_URL: ${{ vars.ELDRA_GATEWAY_URL }}
          ELDRA_ORG_ID: ${{ vars.ELDRA_ORG_ID }}
          ELDRA_SITE_ID: ${{ vars.ELDRA_SITE_ID }}
          ELDRA_BUILD_TOKEN: ${{ secrets.ELDRA_BUILD_TOKEN }}
          ELDRA_SITE_URL: ${{ vars.ELDRA_SITE_URL }}
      - uses: actions/upload-artifact@v4
        with:
          name: eldra-build
          path: .output/public
          include-hidden-files: true
          if-no-files-found: error
          retention-days: 1
  deploy:
    needs: build
    runs-on: ubuntu-latest
    steps:
      - uses: actions/setup-node@v4
        with: { node-version: 20 }
      - uses: actions/download-artifact@v4
        with:
          name: eldra-build
          path: .output/public
      # Use the same version as @eldrajs/theme-cli in package.json.
      - run: npx --yes @eldrajs/theme-cli@<version> deploy
        env:
          npm_config_ignore_scripts: 'true'
          ELDRA_API_URL: ${{ vars.ELDRA_API_URL }}
          ELDRA_DEPLOY_TOKEN: ${{ secrets.ELDRA_DEPLOY_TOKEN }}
          ELDRA_TRIGGER_DEPLOYMENT_ID: ${{ github.event.client_payload.deploymentId }}
```

Set these in your repository's settings:

- **Variables:** `ELDRA_GATEWAY_URL`, `ELDRA_ORG_ID`, `ELDRA_SITE_ID`, `ELDRA_SITE_URL`,
  `ELDRA_API_URL`.
- **Secrets:** `ELDRA_BUILD_TOKEN` and `ELDRA_DEPLOY_TOKEN`.

::: warning Keep the two jobs apart
The build job runs code from every package you install. So it never gets the deploy token. Only
the deploy job has it, and that job installs nothing but the CLI, with install scripts off.
Keep this split when you adapt the workflow.
:::

The starter has the same pipeline for GitLab (`.gitlab-ci.yml`) and Bitbucket
(`bitbucket-pipelines.yml`).

More: [Wiring rebuilds](../../examples/starter-nuxt/README.md#wiring-rebuilds)

## SEO basics

Merchants set titles, descriptions and share images in Studio, under **Website and theme → SEO**.
They can also set them per page, or hide a page from search engines. Your theme writes them into
each page's head with `useEldraSeo`. The starter already does this.

A deploy build is a production build, which search engines may index. Set `ELDRA_SITE_URL`, or
there are no canonical links. A production build also writes `robots.txt` and `sitemap.xml` from
the merchant's settings. Do not ship your own copies in `public/`, or the generated ones are
skipped. The preview address is always kept out of search engines.

More: [Page titles and SEO](../theme-seo.md)

## Site icons

Icons belong to the merchant, so they set them in Studio's site settings. It takes one square
image, at least 512 px, in PNG, JPEG or WebP. The build adds the favicon, the Apple touch icon and
a web app manifest to every page. There is nothing to code.

Until a merchant sets icons, your theme's own files in `public/` are used.

More: [Site icons](../theme-reference.md#site-icons)

## Built-in analytics

A deployed site reports page views to the organisation's analytics in Studio, with no code. It
uses no cookies and stores nothing in the browser. It never runs in `pnpm dev`, a preview build or
the page builder.

Two things to know:

- Visits only count from addresses in **Settings → General → Storefront origins**. Add the live
  domain when it is connected.
- To switch analytics off, set `eldra: { analytics: false }` in `nuxt.config.ts`, or
  `ELDRA_ANALYTICS=off`.

Your blocks can send their own events with `useEldraAnalytics().track(name, props)`.

More: [Built-in analytics](../theme-reference.md#built-in-analytics)

## Next

- [Blocks and fields](blocks.md): add the blocks your merchant needs.
- [Pages, routes and menus](pages-and-routes.md): product pages, links and languages.
- [The deploy loop](../theme-deploy-loop.md): every detail of build, deploy and rebuild.
