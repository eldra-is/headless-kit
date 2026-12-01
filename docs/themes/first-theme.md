# Build your first theme

In this guide you create a theme from the starter, run it on your machine and change a block.
Then you validate it and see it in Studio's page builder.

You need Node, pnpm and an Eldra organisation with the page builder switched on.

## 1. Create the theme

```bash
npx @eldrajs/theme-cli init my-site
cd my-site
pnpm install
```

`init` is the `eldra-theme init` command from `@eldrajs/theme-cli`. It copies the starter into
`my-site`. The folder must be empty or not exist yet.

Everything it copies is your own source code. Change any of it. Only `@eldrajs/ui` stays an
ordinary package you install and update.

## What you get

```
my-site/
  blocks/          one folder per block: block.json, Block.vue, mock.json
  pages/           sample pages, also what a new site starts with
  app/             the Nuxt app: layout, storefront code, helpers
  i18n/            the theme's own words, in en-US and is-IS
  tokens.json      colours and layout widths merchants can change
  stories/         Storybook stories (block stories are generated)
  test/            page tests and accessibility checks
  nuxt.config.ts   loads @eldrajs/theme-nuxt
  package.json     scripts, and your theme id
  .github/workflows/eldra-deploy.yml   a ready deploy pipeline
```

The starter also ships a `.gitlab-ci.yml` and a `bitbucket-pipelines.yml`.

The important folder is `blocks/`. Each block is three files:

- `block.json` lists the fields a merchant fills in.
- `Block.vue` renders the block.
- `mock.json` is the content a block starts with when a merchant inserts it.

More: [Starter kit conventions](../starter-kit.md)

## 2. Give your theme its id

Open `package.json` and find the `eldra` key:

```json
"eldra": { "themeId": "starter", "defaultLocale": "en-US" }
```

Change `starter` to a short name for your theme, such as `shop`. Use lower-case letters, digits and
hyphens.

::: warning Choose the id once
Studio files your blocks and their content under this id. Changing it later makes a new theme as
far as Studio is concerned. Two themes in one organisation need different ids.
:::

More: [Theme id and schema ownership](../theme-reference.md#theme-id-and-schema-ownership)

## 3. Connect it to your organisation

The theme reads content and products from your organisation. It needs two values:

- `ELDRA_GATEWAY_URL`: your organisation's public API address.
- `ELDRA_ORG_ID`: your organisation id. Find it in Studio under **Settings → General**.

If your organisation has more than one website, also set `ELDRA_SITE_ID`. That is the site this
theme builds. With one site, leave it out.

::: tip Allow your dev address
The browser reads products and carts straight from Eldra. Add `http://localhost:3000` in Studio
under **Settings → General → Storefront origins**, or those reads fail.
:::

## 4. Run it locally

```bash
ELDRA_GATEWAY_URL=https://web-gateway.example.com ELDRA_ORG_ID=<org-id> pnpm dev
```

Open `http://localhost:3000`. You see your organisation's published pages, drawn by your theme.

Without the two values, `pnpm dev` still starts. The commerce blocks just have nothing to show.

## 5. See your blocks in Storybook

```bash
pnpm storybook
```

Open `http://localhost:6007`. Every block has a story under **Blocks**, such as `Blocks/hero`.
You get these stories for each block:

- **Default**: the block with its sample content and demo images.
- **Inserted**: the block exactly as it looks right after a merchant inserts it.
- One story per variant, when the block has a `variant` field.

You never write these stories. They are generated each time Storybook starts. The sample pages
have stories too, under **Pages**.

More: [Storybook and generated previews](../starter-kit.md#4-storybook-and-generated-previews)

## 6. Change a block

Open `blocks/hero/mock.json` and change the heading:

```json
"heading": "Hello from my first theme",
```

Save. The hero's Default story in Storybook updates, and so does the dev server. You do not need to
restart either. The same goes for `Block.vue`, `block.json`, `tokens.json` and `i18n/*.json`.

Now try a field. Add one to `blocks/hero/block.json`, give it a value in `mock.json`, and read it
in `Block.vue`. Then refresh the block types, so TypeScript knows the new field:

```bash
pnpm exec eldra-theme types --blocks
```

To start a block from scratch, scaffold it:

```bash
pnpm exec eldra-theme scaffold block my-block
```

::: tip Refresh the previews
Studio's block picker shows a picture of each block. After changing a block, run
`pnpm previews` and commit the result. `pnpm test` fails while a picture is out of date. The first
time, run `pnpm exec playwright install chromium`.
:::

More: [Blocks and fields](blocks.md)

## 7. Validate

```bash
pnpm validate
```

This runs the same block check a build runs, with no connection needed. A good result looks like
this:

```
OK — 35 blocks valid
```

Otherwise it lists each problem, names the block and field, and exits with an error. Fix them
before you deploy. Commit `.eldra/manifest.json`, and it also warns about a field change that
would break content merchants already wrote.

More: [Validate](../theme-deploy-loop.md#2-validate)

## 8. See it in the page builder

The page builder does not load your laptop. It loads your theme's deployed preview. So deploy
once, and the builder picks it up.

1. In Studio, go to **Settings → Site → Deploy token** and create a token.
2. Build and deploy:

   ```bash
   ELDRA_GATEWAY_URL=https://web-gateway.example.com ELDRA_ORG_ID=<org-id> pnpm generate
   ELDRA_API_URL=https://api.studio.example.com \
   ELDRA_DEPLOY_TOKEN=<deploy-token> pnpm exec eldra-theme deploy
   ```

3. Wait for `status: SUCCESS`.
4. Open the page builder in Studio.

The first deploy adds your blocks to Studio and gives the site its starting pages. Insert a hero on
a page. It arrives with the heading you wrote in `mock.json`. Select it and change its fields.

From now on, the loop is: change a block locally, check it in Storybook and the dev server, then
deploy. The builder shows the new version after the deploy.

::: warning Keep the deploy token secret
It can publish your site. Never commit it, and never put it in `nuxt.config.ts` or a `.env` file in
the repository.
:::

More: [Deploy and go live](deploy.md)

## Next

- [Blocks and fields](blocks.md): write your own blocks and the fields merchants fill in.
- [Pages, routes and menus](pages-and-routes.md): product pages, starting pages, links and
  languages.
- [Styling and texts](styling.md): make it look like the brand.
- [Deploy and go live](deploy.md): ship from CI and let merchants' publishes rebuild the site.
