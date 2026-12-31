# @eldrajs/theme-cli

CLI for Eldra themes: scaffold a new theme from the starter, generate new blocks, validate a
theme's blocks against the manifest schema (locally or against a Studio org's live field-type
registry), generate TypeScript types for an org's CMS schemas, and deploy a static build to
Eldra.

```bash
pnpm add -D @eldrajs/theme-cli
```

## Usage

```bash
pnpm exec eldra-theme init my-site   # --theme-id <id>, --locale is-IS
pnpm exec eldra-theme init my-site --template northwind   # one of Eldra's site templates
pnpm exec eldra-theme scaffold block hero
pnpm exec eldra-theme validate
pnpm exec eldra-theme manifest
pnpm exec eldra-theme types --schemas page,hero --out generated/eldra.d.ts
pnpm exec eldra-theme deploy
```

`eldra-theme init` copies the starter with the `@eldrajs/*` versions this CLI was released with and
names the theme after its directory: the package name and `eldra.themeId`, which is permanent after
the first deploy (`--theme-id` says another). `--locale` is the default language of the theme's own
texts, `en-US` or `is-IS`. It also writes a `.gitignore`, a `packageManager`, its own version into the
deploy pipelines, and a `pnpm-workspace.yaml` with the install scripts pnpm may run and fixed versions
of build tools with known advisories. Inside an existing pnpm workspace that file is left out, since
pnpm reads the workspace's own.

### `eldra-theme init --template`

Starts from one of [Eldra's site templates](https://github.com/eldra-is/headless-kit/tree/main/templates)
instead of the starter: the newest version that is not withdrawn, or the one you name
(`northwind@1.0.0`). It is the project Eldra itself builds for the shops on that template, with its
lockfile and without the starter's tests, stories and deploy pipelines.

The theme keeps the template's own theme id (`northwind`), not one made from the directory's name.
A shop's content is filed under that id, so **a shop that is on the template and goes on from its own
copy must keep it**; pass `--theme-id` only for a new site. The copy is yours: Eldra's fixes to the
template no longer reach it. See [the deploy
loop](https://github.com/eldra-is/headless-kit/blob/main/docs/theme-deploy-loop.md#start-from-a-site-template).

The templates come from the kit's repository on GitHub, where each published version is a commit. The
archive is refused, and nothing is written, when it is another commit's or holds a link, a path outside
itself, a file twice, or more than a template may have. An id that is not there is answered with the
ids there are.

`eldra-theme validate` prints a warning, and still passes, when blocks have no `preview.png`.

`eldra-theme types` writes the org's CMS schema types, including a `declare module '@eldrajs/sdk'`
block that fills the SDK's `EldraProductExtensions` registry, so `product.extensions` is typed. Pass
`--no-sdk-augmentation` in a project that does not depend on `@eldrajs/sdk`; the file then has plain
interfaces only and never names a module the project cannot resolve. `eldra-theme types --blocks`
writes only `.eldra/block-types.d.ts`, from the theme's `block.json` files, with no gateway.

### `eldra-theme manifest`

Writes `.eldra/manifest.json` exactly as `nuxi generate` would emit it, without building: the
theme's page schema, block schemas, seeds, roles and form seeds, for a first build that has to
install them before the generate can read them. Run it in the theme directory; `--out <path>`
writes elsewhere (relative to the theme).

It loads the theme's own `nuxt.config` through the theme's own Nuxt (`nuxt/kit`, resolved from the
theme directory, so the CLI itself depends on no framework), takes the options
`@eldrajs/theme-nuxt` hands its Vite plugin from the module's `eldra:theme-options` hook, and runs
the plugin's own scan over them (`scanThemeOptions` from `@eldrajs/vite-plugin-theme/scan`), with the
previous `.eldra/manifest.json` as history, as a build does. There is no Vite build, and no gateway
call: the module is loaded with `eldra.manifestOnly`, which skips its build-time platform reads. On
the starter it takes about half a second. It exits non-zero, with the reason, when Nuxt is not
installed, the module never reports its options (not in `modules`, or older than this command), or
the scan fails. Needs `@eldrajs/theme-nuxt` with the `eldra:theme-options` hook.

See [docs/theme-reference.md](../../docs/theme-reference.md) for the full theme integration guide.

## Development

The CLI's tests exercise the built `dist/cli.js` as a subprocess, so `pnpm build` must run before
`pnpm test` (the workspace's `pnpm test` from the repo root builds nothing itself; run `pnpm build`
first, or `pnpm --filter @eldrajs/theme-cli build` then `pnpm --filter @eldrajs/theme-cli test`).
