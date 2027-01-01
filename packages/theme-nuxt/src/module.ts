import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join, resolve } from 'node:path';
import {
  addImports,
  addPlugin,
  addServerHandler,
  addServerPlugin,
  addTemplate,
  addVitePlugin,
  createResolver,
  defineNuxtModule,
} from '@nuxt/kit';
import type { NuxtModule, NuxtPage } from '@nuxt/schema';
import {
  buildDynamicRoutePath,
  catalogRouteTarget,
  createEldraClient,
  EldraClientError,
  applyLookDesignTokens,
  ELDRA_LOOK_ATTRIBUTE,
  normalizeThemeDesignTokens,
  parseDynamicRoutePattern,
  resolvePagePath,
  stripStega,
  VISITOR_COUNTRY_PATH,
  type CatalogDoc,
  type EldraClient,
  type EldraRetryOptions,
  type EntryDoc,
  type SeoSetting,
  type StructuredDataType,
  type SitemapLimits,
  type ThemeDesignTokens,
} from '@eldrajs/theme-core';
import { createEldraClient as createEldraCommerceClient } from '@eldrajs/sdk';
import eldraTheme, {
  resolveDeclared,
  type DeclaredDataTypeSeed,
  type DeclaredFormSeed,
  type DeclaredSeed,
  type DeclaredThemeCodePage,
  type DeclaredValue,
  type EldraThemeOptions,
  type ManifestRoute,
  type ManifestTemplateRoles,
  type ThemeManifestCapabilities,
} from '@eldrajs/vite-plugin-theme';
import type { LayoutBreakpoints } from '@eldrajs/theme-core/layout';
import { listingQueryHeadScript } from '@eldrajs/theme-core/listing-query';
import { catalogDocRouteRefs, listCatalogDocs, type CatalogRouteKind } from './runtime/catalog';
import { readThemeLooks } from '@eldrajs/vite-plugin-theme/scan';
import { resolveBuildTarget } from './buildTarget';
import { addKitTranspile } from './kitTranspile';
import { resolveAnalyticsConfig, type AnalyticsOption } from './runtime/analytics';
import { readCrawlSettings, type CrawlSetting } from './runtime/crawl';
import { buildCrawlFiles, type CrawlRoute } from './runtime/crawlOutput';
import {
  buildRedirectsFile,
  readRedirects,
  readThemeRedirects,
  type RedirectsSetting,
} from './runtime/redirects';
import { readStoreCommerce, type StoreCommerce } from './runtime/commerce';
import { resolveSameOriginApi } from './runtime/apiBase';
import {
  CURRENCY_PAGES_FILE,
  CURRENCY_PAGES_MAX_PAGE_FILES,
  CURRENCY_PAGES_PREFIX,
  currencyCopyPath,
  currencyPagesFile,
  currencyPagesFit,
  planCurrencyPages,
  resolveCurrencyPagesMode,
  type CurrencyPages,
} from './runtime/currencyPages';
import { readStoreRegion, type StoreRegion } from './runtime/region';
import { readStoreAmounts } from './runtime/storeAmounts';
import type { StoreAmounts } from '@eldrajs/sdk';
import { readDesignTokens } from './runtime/designTokens';
import { matchesPage, NOT_FOUND_PATH, writeNotFoundPages } from './runtime/notFoundPages';
import { resolveLook, unreadLookWarning } from './runtime/look';
import { readFormDefinitions, type FormDefinitions } from './runtime/forms';
import { buildSiteIconOutput, type GeneratedIconFile } from './runtime/siteIconAssets';
import { normalizeLocale } from './runtime/locale';
import {
  localePathFor,
  readStoreLocales,
  resolveLocaleRouting,
  type EldraLocaleRouting,
  type StoreLocales,
} from './runtime/locales';
import { readThemeMessages, resolveSiteMessages } from './runtime/messages';
import { listAllEntries } from './runtime/resolveRoute';
import { prerenderMemoStats } from './runtime/prerenderMemo';
import { createLiveIdsCollector, type PrerenderedRoute } from './runtime/liveIds';
import { createAudiencesCollector, parsePageAudience } from './runtime/audiences';
import { clearPrerenderMemo } from './runtime/prerenderMemoState';
import { clearPrerenderReadCache, prerenderReadCacheStats } from './runtime/prerenderReadCache';
import { readSeo } from './runtime/seo';
import { readSiteIcons, resolveSiteIcons } from './runtime/siteIcons';
import { readContractVersion } from './runtime/contractVersion';
import {
  readSiteProfile,
  resolveSiteProfile,
  type ResolvedSiteProfile,
} from './runtime/siteProfile';

export interface ModuleOptions {
  gatewayUrl: string;
  orgId: string;
  /**
   * The website this theme is built for, when the organisation has several (a UUID). Defaults to
   * `ELDRA_SITE_ID`, which Eldra's builds set. Sent as `siteId` on the gateway reads whose answer
   * is one site's — the CMS page and route-template reads, theme texts, design tokens, site icons,
   * SEO, crawl, site profile, redirects and forms — at build time and from the browser. Without
   * it an organisation with several sites refuses those reads (`400 CMS_SITE_REQUIRED` /
   * `SITE_REQUIRED`); one with a single site needs none.
   */
  siteId?: string;
  studioOrigins: string[];
  pageSchema: string;
  routeTemplateSchema: string;
  locale?: string;
  routes?: ManifestRoute[];
  customPages?: DeclaredThemeCodePage[];
  /** What to seed a site with on its first deploy: route templates (at most 8)
   * and static pages (`{ page: { slug }, title, blocks }`, at most 16) in one
   * list. A seed is ignored once the site has a template for its route pattern,
   * or a page with its slug, so nothing a merchant has edited is overwritten by
   * a later deploy. A function is called on every scan, so `nuxi dev` writes the seeds as they
   * are on disk now rather than as they were when the config loaded (`DeclaredValue`). */
  templates?: DeclaredValue<DeclaredSeed[]>;
  /** The block data behind the `header`/`footer` roles the declared
   * `templates` layouts may reference. See that package's changelog for the
   * validation rules. A value or a function, as `templates`. */
  templateRoles?: DeclaredValue<ManifestTemplateRoles>;
  /** The forms a site is created with on its first deploy (at most 8). The build also reads each
   * one's definition from the platform and bakes it into the site, so a form renders with no
   * request in the visitor's browser. Never overwrites a form the merchant has edited. A value or
   * a function, as `templates`. */
  formSeeds?: DeclaredValue<DeclaredFormSeed[]>;
  /** Further form keys to bake at build time, for forms a theme references that it does not seed
   * (a merchant-made form a block names by default). Each read is independently fail-soft. */
  forms?: string[];
  /** The data types (at most 16) the organisation is given on deploy: something the shop asks its buyers for, such
   * as a prescription. Created when the key is absent; never overwrites a type the merchant has edited. A value or a
   * function, as `templates`. */
  dataTypeSeeds?: DeclaredValue<DeclaredDataTypeSeed[]>;
  tailwind?: boolean;
  /** The theme's own tablet/normal layout breakpoints (min-width px), so
   * Studio's UI can react to the theme's actual ranges (its side panels
   * overlay the preview at `tablet + 100`px) instead of a value the theme
   * may not share. Resolved and validated in @eldrajs/theme-core
   * (resolveLayoutBreakpoints) — an invalid pair falls back to the defaults
   * (768/1024) with a console warning rather than failing the build.
   * Reaches both the layout stylesheet and `theme:ready` via the theme
   * manifest (`virtual:eldra/manifest`), the one resolved value every
   * consumer reads. */
  breakpoints?: LayoutBreakpoints;
  /**
   * The look (`looks.json`) to draw a build in that has no platform to ask, such as `nuxi dev`
   * without credentials: the theme's default when unset. `ELDRA_LOOK` sets it too. A site's own
   * design always wins.
   */
  look?: string;
  /**
   * How hard every gateway read tries again when the gateway says "not now" —
   * a `429` from its rate limit, a `503` while it restarts, a dropped
   * connection. Defaults to five attempts with exponential backoff and jitter,
   * honouring `Retry-After`; `{ attempts: 0 }` turns it off.
   *
   * It is what keeps a static build of a large site alive: a `nuxi generate`
   * is thousands of reads from one address, which is enough to meet a
   * per-minute rate limit, and with `nitro.prerender.failOnError` set (as it
   * should be) one refusal ends the build. Reaches **both** transports — this
   * module's own prerender reads and the theme's at request time
   * (`@eldrajs/theme-core`), and the platform read behind `commerce`/`locales`
   * (`@eldrajs/sdk`) — and is carried in the public runtime config, so a
   * storefront building its own commerce client reads the same policy.
   */
  retry?: EldraRetryOptions;
  /**
   * The site's public origin (`https://shop.example`), used for canonical URLs and absolute share
   * images. Defaults to `ELDRA_SITE_URL`. Without it no canonical or `og:url` is written, because
   * both must be absolute and a guessed host is worse than none.
   */
  siteUrl?: string;
  /**
   * Which schema.org JSON-LD a page may write (`useStructuredData`): `disable` is `true` for none,
   * or the node kinds to leave out (`'product' | 'breadcrumb' | 'itemList' | 'article' |
   * 'organization' | 'website'`). A function cannot be serialised into the runtime config, so editing a node is
   * `provideStructuredData(extend)` at runtime instead.
   */
  structuredData?: { disable?: StructuredDataType[] | boolean };
  /**
   * `'production'` for the build that serves the public site (the default); `'preview'` is a preview
   * build, which is always `noindex`. Defaults to `ELDRA_BUILD_TARGET`: production unless that is
   * `preview`.
   */
  buildTarget?: 'production' | 'preview';
  /**
   * `sitemap.xml` (and `robots.txt`) generation. Both are written into the static output of a
   * `nuxi generate`/`build` from the prerendered routes; a `public/robots.txt` or
   * `public/sitemap.xml` of the theme's own is never replaced. `false` turns the sitemap off.
   * The limits are sitemaps.org's (50,000 URLs, 50 MiB per file) and exist as options for tests.
   */
  sitemap?: false | SitemapLimits;
  /**
   * Built-in analytics on the deployed site: the Eldra tracker (`@eldrajs/sdk`'s
   * `analyticsTrackerScript`) is loaded on **production** builds that have an organisation id —
   * never under `nuxi dev`, in a preview build, in a Studio preview frame or without credentials —
   * and `useEldraAnalytics().track()` sends custom events. `false` (or `{ enabled: false }`, or
   * `ELDRA_ANALYTICS=off`) opts out. `eventOrigin` (or `ELDRA_ANALYTICS_ORIGIN`) is a first-party
   * origin (`https://shop.example`, no path) that receives events instead of the gateway, for a
   * proxy on the site's own domain. No cookie or storage identifier is written.
   */
  analytics?: AnalyticsOption;
  /** Keeps a landing's campaign `utm_*` tags for cart adds once the visitor agrees (docs/themes.md, Campaign attribution); `false` leaves it out. */
  campaignAttribution?: boolean;
  /**
   * **Currency pages** (the package README, "Currency pages"): how a store that sells in more than
   * one currency is built. `true` or `'copies'` (the default for now): every page prerendered once
   * more per other currency under `/_c/<CUR>/`, which the site's router serves at the visitor's own
   * path from their `eldra_currency` cookie. `'router'`: **one prerender** per page, in the default
   * currency, which the site's router writes in the visitor's currency when it serves it (WS-1943).
   * `false`: the default currency only, as before. Unset, `ELDRA_CURRENCY_PAGES` (`copies`,
   * `router`, `off`) decides.
   */
  currencyPages?: boolean | 'copies' | 'router';
  /**
   * **The same-origin API** (`./runtime/apiBase.ts`, docs/my-account.md): in a browser, every
   * gateway read and write goes to the site's own `/_eldra/api`, which Eldra's site router passes
   * to the gateway with the shopper's session cookie. That is what signs in a customer's account
   * calls on a static site. The prerender always reads `gatewayUrl` directly, and a loopback host
   * (a local `nuxi generate` served from your machine) keeps reading it too.
   *
   * **Off by default.** Turn it on (this option, or `ELDRA_SAME_ORIGIN_API=on`) once your platform
   * serves `/_eldra/api`, that is once the site router and Core sessions are live; a later release
   * of this module flips the default. The option wins over the variable. A site you host yourself,
   * not through `eldra-theme deploy`, leaves it off: no router answers `/_eldra/api` there.
   */
  sameOriginApi?: boolean;
  /**
   * Set by `eldra-theme manifest` (through `loadNuxt`'s overrides), not by a theme: the module is
   * loaded only to read the theme options (the `eldra:theme-options` hook), so `setup()` registers
   * everything as usual but makes none of its platform reads. None of them shapes the manifest;
   * skipping them keeps the dry run off the network and free of their fail-soft warnings.
   */
  manifestOnly?: boolean;
}

declare module '@nuxt/schema' {
  interface NuxtHooks {
    /**
     * Called once from this module's `setup()` with the options it hands `eldraTheme()`, the
     * `@eldrajs/vite-plugin-theme` plugin: everything `.eldra/manifest.json` is made from (routes,
     * code pages, seeds, roles, form seeds, breakpoints, capabilities, framework, theme root).
     * `eldra-theme manifest` reads it after `loadNuxt()` and runs the plugin's own scan
     * (`scanThemeOptions` from `@eldrajs/vite-plugin-theme/scan`) with no Vite build. Treat the
     * object as read-only: the plugin closes over this exact object. `resolveMessages` and
     * `resolveTokens` are set on it later in `setup()`; they shape only the virtual modules,
     * never the manifest.
     */
    'eldra:theme-options': (options: Readonly<EldraThemeOptions>) => void | Promise<void>;
  }
}

/** A route as Nitro hands it to `prerender:generate`, before it counts an `error` as a failed one. */
type GeneratedRoute = PrerenderedRoute & { error?: { statusCode: number }; skip?: boolean };

/** The slice of Nitro's runtime context this module reads from `nitro:init`. */
interface NitroInitContext {
  hooks: {
    hook: ((name: 'prerender:init' | 'prerender:done' | 'compiled', callback: () => void) => void) &
      ((name: 'prerender:generate', callback: (route: GeneratedRoute) => void) => void);
  };
  options: { output: { publicDir: string } };
}

/**
 * What this runtime can do that Studio offers only to a deployment that has it: a draft preview
 * session (`./runtime/previewSession.ts`), and live value markers with their per-route id list
 * (`./runtime/liveIds.ts`). Declared in every manifest; Core's ingest accepts both from
 * site-service v3.21.0 and drops a capability it does not know, so a deployment says what it has
 * and Studio offers it (a price change is swapped at the edge instead of rebuilding the site).
 */
const THEME_NUXT_CAPABILITIES: ThemeManifestCapabilities = { draftPreview: 1, liveValues: 1 };

const eldraModule: NuxtModule<ModuleOptions> = defineNuxtModule<ModuleOptions>({
  meta: {
    name: '@eldrajs/theme-nuxt',
    configKey: 'eldra',
    compatibility: { nuxt: '>=4.7.0' },
  },
  defaults: {
    gatewayUrl: process.env.ELDRA_GATEWAY_URL ?? '',
    orgId: process.env.ELDRA_ORG_ID ?? '',
    siteId: process.env.ELDRA_SITE_ID ?? '',
    locale: process.env.ELDRA_LOCALE ?? undefined,
    // A preview bridge must be explicitly scoped by the consuming theme.
    // Never supply a broad fallback origin.
    studioOrigins: [],
    pageSchema: 'page',
    routeTemplateSchema: 'route-template',
    tailwind: false,
    siteUrl: process.env.ELDRA_SITE_URL ?? '',
    look: process.env.ELDRA_LOOK || undefined,
  },
  async setup(options, nuxt) {
    const resolver = createResolver(import.meta.url);
    const studioOrigins = validateStudioOrigins(options.studioOrigins);
    // Resolved here, not in `defaults`, so a mistyped ELDRA_BUILD_TARGET warns once, in context.
    const buildTarget = options.buildTarget ?? resolveBuildTarget(process.env.ELDRA_BUILD_TARGET);
    // Blank is "no site": the gateway then picks it as it always has (an organisation's only site).
    const siteId = (options.siteId ?? '').trim();

    // A named, mutable object — not an inline literal — because `resolveMessages` below is set
    // only after this module's own platform read settles, near the end of `setup()`. `eldraTheme`
    // closes over this exact object, so Vite's hooks (which all run after `setup()` resolves) see
    // whatever is on it by the time they run, not a snapshot taken here.
    const themeOptions: EldraThemeOptions = {
      framework: 'nuxt',
      capabilities: THEME_NUXT_CAPABILITIES,
      routes: options.routes,
      customPages: options.customPages,
      templates: options.templates,
      templateRoles: options.templateRoles,
      formSeeds: options.formSeeds,
      dataTypeSeeds: options.dataTypeSeeds,
      themeDir: nuxt.options.rootDir,
      tailwind: options.tailwind,
      breakpoints: options.breakpoints,
    };
    await nuxt.callHook('eldra:theme-options', themeOptions);
    addVitePlugin(eldraTheme(themeOptions));
    addKitTranspile(nuxt.options.build.transpile);
    if (options.tailwind === true) {
      nuxt.options.css.push('virtual:eldra/tailwind-theme.css');
    }

    const existingRuntimeConfig = nuxt.options.runtimeConfig.public.eldra as
      | Partial<ModuleOptions>
      | undefined;
    // Do not deep-merge this object: defu concatenates configured origin arrays
    // with module defaults, which would silently re-authorize a default wildcard.
    nuxt.options.runtimeConfig.public.eldra = {
      ...existingRuntimeConfig,
      gatewayUrl: options.gatewayUrl,
      // Whether a browser on the deployed site reads through its own `/_eldra/api` (`useEldraApiBase`).
      sameOriginApi: resolveSameOriginApi({ option: options.sameOriginApi, env: process.env }),
      orgId: options.orgId,
      // `''` rather than `undefined` for no site: the key has to survive the payload.
      siteId,
      studioOrigins: [...studioOrigins],
      pageSchema: options.pageSchema,
      routeTemplateSchema: options.routeTemplateSchema,
      // Normalised here too, so a blank `ELDRA_LOCALE` or `eldra.locale`
      // reaches the client as "no locale" rather than an empty `?locale=`.
      locale: normalizeLocale(options.locale) ?? null,
      // What the store sells in, filled in below once the platform has
      // answered. Written here as well so the key exists for anything that
      // reads this object during another module's own `setup`.
      commerce: null as StoreCommerce | null,
      // Which locales the site serves, filled in below from the same platform read. Written here
      // first for the same reason: the key has to exist before another module's `setup` can look
      // for it. See `./runtime/locales.ts`.
      locales: null as StoreLocales | null,
      // The organisation's regional format (the locale money, numbers and dates are written in,
      // and the time zone they are shown in — not the content locale), filled in below from the
      // same platform read. Written here first for the same reason. See `./runtime/region.ts`.
      region: null as StoreRegion | null,
      // The store's amounts for `⟦store …⟧` price tokens (the free-shipping threshold per
      // currency), filled in below from the same platform read. See `./runtime/storeAmounts.ts`.
      storeAmounts: null as StoreAmounts | null,
      // The currencies this build writes page copies in (`./runtime/currencyPages.ts`), filled in
      // below from the commerce read; `null` for a store selling in one currency, with the option
      // off, or in mode `router` (one prerender the router writes in every currency).
      currencyPages: null as CurrencyPages | null,
      // The organisation's resolved design-token catalog (the theme's own tokens with the site's
      // overrides already applied), filled in below from the same platform read settling. Written
      // here first for the same reason `commerce`/`locales` are: the key has to exist before
      // another module's own `setup` looks for it. See `./runtime/designTokens.ts`.
      designTokens: null as ThemeDesignTokens | null,
      // `null`, not `undefined`: the key has to survive the payload so a
      // storefront's own client (`examples/starter-nuxt`'s storefront plugin)
      // reads the same policy the module's reads use.
      retry: options.retry ?? null,
      // Which structured-data nodes pages may write; `useStructuredData` reads it. `false` rather
      // than `undefined`: the key has to survive the payload.
      structuredData: { disable: options.structuredData?.disable ?? false },
      // The `Organization` node's inputs (name, logo, social links, contact), filled in below once
      // the platform read settles. Written here first for the same reason `commerce` is.
      siteProfile: null as ResolvedSiteProfile | null,
      // The platform's web contract version, filled in below once its read settles; `null` when it
      // could not be read, which a theme takes for a platform older than whatever it asks about.
      // Written here first for the same reason `commerce` is. See `./runtime/contractVersion.ts`.
      contractVersion: null as string | null,
      // The form definitions the build baked (`./runtime/forms.ts`), filled in below once the
      // platform read settles. Written here first for the same reason `commerce` is.
      forms: {} as FormDefinitions,
      // Whether the deployed site reports to the Eldra tracker, and to which origin; see
      // `./runtime/analytics.ts` and the `analytics` option.
      analytics: resolveAnalyticsConfig({
        option: options.analytics,
        env: process.env,
        dev: nuxt.options.dev,
        production: buildTarget === 'production',
        orgId: options.orgId,
      }),
    };
    // The page-title and SEO inputs `useEldraSeo` reads (`./runtime/composables/useEldraSeo.ts`):
    // the platform's SEO setting (filled in below once the read settles), the site's origin and
    // name, and whether this is a preview build, which is always `noindex`.
    nuxt.options.runtimeConfig.public.eldraSeo = {
      setting: null as SeoSetting | null,
      siteUrl: options.siteUrl ?? '',
      siteName: seoSiteName(nuxt.options.app.head.title),
      isPreview: nuxt.options.dev || buildTarget !== 'production',
    };

    // The read-only build token (never the deploy token) a build sends as `X-Eldra-Build-Token` (its own rate-limit bucket). Kept out
    // of runtime config entirely: Nitro inlines private defaults into the server build. The module's
    // own build-time clients read `process.env`; `useEldraBuildToken` reads it at call time, during
    // a prerender only. See `./runtime/buildToken.ts`.
    const buildToken = (process.env.ELDRA_BUILD_TOKEN ?? '').trim();

    // A draft preview session's route: before Nuxt's router reads the payload's path.
    addPlugin({
      src: resolver.resolve('./runtime/previewSessionRoute'),
      mode: 'client',
    });
    // A prerendered page hydrates at the path it was rendered for, not the host's trailing slash.
    addPlugin({
      src: resolver.resolve('./runtime/renderedPathPlugin'),
      mode: 'client',
    });
    // A click onto a page only some visitors may see is checked with the site's router first.
    addPlugin({
      src: resolver.resolve('./runtime/audienceGuardPlugin'),
      mode: 'client',
    });
    // A currency copy's render: before Nuxt's router, so the app sees the visitor's own path.
    addPlugin(resolver.resolve('./runtime/currencyPagesPlugin'));
    addPlugin(resolver.resolve('./runtime/plugin'));
    // The build's read cache (`./runtime/prerenderReadCache.ts`): a prerender reads each public
    // gateway URL once. A plugin written into the build directory, so Nitro bundles it and decides
    // `import.meta.prerender` itself (a runtime file of this package may be loaded unbundled).
    const readCachePlugin = addTemplate({
      filename: 'eldra/prerender-read-cache.mjs',
      write: true,
      getContents: () =>
        [
          `import { installPrerenderReadCache } from ${JSON.stringify(resolver.resolve('./runtime/prerenderReadCache.js'))};`,
          'export default function eldraPrerenderReadCache() {',
          `  if (import.meta.prerender) installPrerenderReadCache(${JSON.stringify(options.gatewayUrl)});`,
          '}',
        ].join('\n'),
    });
    addServerPlugin(readCachePlugin.dst);
    addServerHandler({
      route: VISITOR_COUNTRY_PATH,
      method: 'get',
      handler: resolver.resolve('./runtime/server/visitor'),
    });
    addPlugin(resolver.resolve('./runtime/analyticsPlugin'));
    if (options.campaignAttribution !== false) {
      addPlugin({
        src: resolver.resolve('./runtime/attributionPlugin'),
        mode: 'client',
      });
    }
    addImports([
      {
        name: 'useEldraBuildToken',
        from: resolver.resolve('./runtime/composables/useEldraBuildToken'),
      },
      {
        name: 'useEldraPageCurrency',
        from: resolver.resolve('./runtime/composables/useEldraPageCurrency'),
      },
      {
        name: 'useEldraPage',
        from: resolver.resolve('./runtime/composables/useEldraPage'),
      },
      {
        name: 'useEldraSeo',
        from: resolver.resolve('./runtime/composables/useEldraSeo'),
      },
      {
        name: 'useEldraAnalytics',
        from: resolver.resolve('./runtime/composables/useEldraAnalytics'),
      },
      // schema.org JSON-LD: write a page's nodes (opt-out per kind via the `structuredData` option,
      // runtime edits via `provideStructuredData`) and read the shop's profile for `Organization`.
      ...['useStructuredData', 'provideStructuredData', 'useSiteProfile'].map((name) => ({
        name,
        from: resolver.resolve('./runtime/composables/useStructuredData'),
      })),
      // The route key a theme's catch-all page gives `<NuxtPage>`; see `./runtime/routePath`.
      { name: 'eldraRouteKey', from: resolver.resolve('./runtime/routePath') },
      {
        name: 'useEldraForms',
        from: resolver.resolve('./runtime/composables/useEldraForms'),
      },
      // The regional format money, numbers and dates are written in (`./runtime/region.ts`).
      {
        name: 'useEldraRegion',
        from: resolver.resolve('./runtime/composables/useEldraRegion'),
      },
      // Where a gateway client sends requests in this context: the site's own `/_eldra/api` on a
      // site Eldra's router serves (`./runtime/apiBase.ts`).
      {
        name: 'useEldraApiBase',
        from: resolver.resolve('./runtime/composables/useEldraApiBase'),
      },
      { name: 'useEldra', from: '@eldrajs/theme-vue' },
      // The active content locale and the path helpers around it. Re-exported from theme-vue
      // rather than defined here: the state lives on the theme context so a **block** can read it
      // through one `inject` with no Nuxt around it (a Storybook story, a unit mount), and this
      // module is what fills it from the route.
      { name: 'useEldraLocale', from: '@eldrajs/theme-vue' },
      { name: 'useEldraLook', from: '@eldrajs/theme-vue' },
      { name: 'useEldraEntry', from: '@eldrajs/theme-vue' },
      { name: 'useEldraPreview', from: '@eldrajs/theme-vue' },
      // A read a theme makes outside Nuxt's async data, started while a draft preview session is
      // covered, keeps the veil up until it has answered (`./runtime/previewSession.ts`).
      {
        name: 'holdPreviewSession',
        from: resolver.resolve('./runtime/previewSession'),
      },
    ]);

    /**
     * How this site's paths and locales line up (`./runtime/locales.ts`). Resolved from the
     * platform's answer at the end of this `setup`, and read by the `prerender:routes` hook below
     * — which Nuxt calls once the build starts, long after that `await` has settled. Until then it
     * is the no-locales shape, which is also the final one for an organisation that configures
     * none and the behaviour every site had before prefixes existed.
     */
    let localeRouting: EldraLocaleRouting = resolveLocaleRouting(null, options.locale);

    /** Every content path the prerender pass discovered, for `sitemap.xml` (`./runtime/crawlOutput.ts`). */
    const crawlRoutes: CrawlRoute[] = [];
    /** Every prerendered address only some visitors may see, for the router (`./runtime/audiences.ts`). */
    const audiences = createAudiencesCollector();
    /** The currencies this build writes page copies in; set from the commerce read at the end of `setup()`. */
    let currencyPlan: CurrencyPages | null = null;
    /** Whether the prerender pass added the copies (`false` when they would not fit the deploy limit). */
    let currencyCopiesAdded = false;
    /** How this build serves the other currencies (`./runtime/currencyPages.ts`'s `CurrencyPagesMode`). */
    const currencyMode = resolveCurrencyPagesMode(
      options.currencyPages,
      process.env.ELDRA_CURRENCY_PAGES
    );
    /** The platform's crawl settings (production builds only), filled in at the end of `setup()`. */
    let crawlSetting: CrawlSetting | null = null;
    let crawlSiteUrl = options.siteUrl ?? '';
    /** The platform's redirect rules (static builds only), filled in at the end of `setup()`. */
    let redirectsSetting: RedirectsSetting | null = null;

    /** `null` in a theme without pages, where every address renders its `app.vue`. */
    let themePages: readonly NuxtPage[] | null = null;
    /** The not-found pages this module asked for, and not the theme. */
    const addedNotFound = new Set<string>();
    nuxt.hook('pages:resolved', (resolved) => {
      themePages = resolved;
    });

    nuxt.hook('prerender:routes', async (ctx) => {
      // A theme that prerenders its not-found page has it in every language its pages answer in
      // (`writeNotFoundPages`): a route none of them matches would fail the build, and so would one a
      // matching page answers with a 404 (`prerender:generate` below).
      if (ctx.routes.has(NOT_FOUND_PATH)) {
        for (const prefixed of localeRouting.prefixed) {
          const path = localePathFor(NOT_FOUND_PATH, prefixed, localeRouting);
          if (ctx.routes.has(path)) continue;
          if (themePages === null || matchesPage(path, themePages)) {
            ctx.routes.add(path);
            addedNotFound.add(path);
          }
        }
      }
      if (options.gatewayUrl === '' || options.orgId === '') {
        console.warn('[eldra] ELDRA_GATEWAY_URL / ELDRA_ORG_ID not set — prerendering "/" only');
        ctx.routes.add('/');
        return;
      }

      const client = createEldraClient({
        gatewayUrl: options.gatewayUrl,
        orgId: options.orgId,
        siteId: siteId || undefined,
        retry: options.retry,
        buildToken: buildToken || undefined,
      });
      // The *reading* locale, which is the override and nothing else: path segments are not
      // translated in v1, so one pass over the default locale's documents produces the path list
      // for every locale and `addRoute` below fans each path out. Reading the page list once per
      // locale would only re-read the same slugs — Core's localized `slug` map is deliberately
      // consulted for the default locale alone.
      const locale = normalizeLocale(options.locale);
      const [pages, templates] = await Promise.all([
        listPageEntries(client, options.pageSchema, locale),
        listRouteTemplateEntries(client, options.routeTemplateSchema, locale),
      ]);
      /** Every page route this pass adds, every locale, for its currency copies at the end. */
      const pageRoutes = new Set<string>();
      // With no builder pages yet, the home page is still built from the theme's own routes.
      if (pages.length === 0) {
        ctx.routes.add('/');
        pageRoutes.add('/');
      }
      const generated = new Set<string>();
      audiences.clear();
      /**
       * One content path, prerendered once per locale: unprefixed for the locale served at `/`,
       * and once more under every other supported locale's prefix. In the **same** pass that
       * discovered the path, so a locale can never be a build behind the pages it serves.
       *
       * `audience` is the record's own (a page's, or a route template target's when it carries
       * one): an address only some visitors may see is written to `.eldra/audiences.json` in
       * every locale, for the router to check, and left out of `sitemap.xml`. One whose audience
       * cannot be read is not built at all, so it can never be served to the wrong visitor.
       */
      const addRoute = (
        path: string,
        meta: Omit<CrawlRoute, 'path' | 'restricted'> = {},
        audience?: unknown
      ): void => {
        const reading = parsePageAudience(audience);
        if (reading.kind === 'invalid') {
          console.warn(`[eldra] skipped ${path}: its audience is not one the platform writes`);
          return;
        }
        const restricted = reading.kind === 'restricted';
        crawlRoutes.push({ path, ...meta, ...(restricted ? { restricted: true } : {}) });
        ctx.routes.add(path);
        pageRoutes.add(path);
        if (restricted) audiences.add(path, reading.audience);
        for (const prefixed of localeRouting.prefixed) {
          const localized = localePathFor(path, prefixed, localeRouting);
          ctx.routes.add(localized);
          pageRoutes.add(localized);
          if (restricted) audiences.add(localized, reading.audience);
        }
      };
      for (const page of pages) {
        const path = resolvePagePath(page, pages);
        generated.add(path);
        addRoute(path, { lastmod: page.updatedAt, seo: page.data.seo }, page.data.audience);
      }
      const codeOwned = new Set((options.customPages ?? []).map((page) => page.path));
      const entriesBySchema = new Map<string, Promise<EntryDoc[]>>();
      const catalogByKind = new Map<CatalogRouteKind, Promise<CatalogDoc[]>>();
      for (const template of templates) {
        const pattern = routeString(template.data.routePattern);
        const schemaApiId = routeString(template.data.schemaApiId);
        const slugField = routeString(template.data.slugField);
        const parsed = parseDynamicRoutePattern(pattern);
        if (parsed === null || parsed.paramName !== slugField || schemaApiId === '') {
          throw new Error(`@eldrajs/theme-nuxt: invalid published route template ${template.id}`);
        }
        const catalogKind = catalogRouteTarget(schemaApiId);
        if (catalogKind !== null) {
          // NOTE: the two branches below disagree on purpose about a path two
          // templates both generate — the catalog branch warns and skips it,
          // the CMS branch throws. Which one a collision hits therefore
          // depends on the order `templates` arrives in: a CMS template
          // reaching a path a catalog template already added fails the build,
          // while the reverse only warns. That asymmetry is deliberate (a
          // merchant's catalog slug must not break a deploy, a theme's own
          // duplicate route must), not an oversight.
          // Catalog records are merchant data the theme does not control, so a
          // single unusable or colliding slug is skipped with a warning naming
          // it — never a failed build for every other product on the site.
          // A category template generates one route per **canonical path**
          // (`/categories/<root>/<child>`), which is the only path its route
          // answers — see `catalogDocRoutes`.
          let catalogPromise = catalogByKind.get(catalogKind);
          if (catalogPromise === undefined) {
            catalogPromise = listCatalogDocs(client, catalogKind, locale);
            catalogByKind.set(catalogKind, catalogPromise);
          }
          for (const { path, doc } of catalogDocRouteRefs(
            catalogKind,
            await catalogPromise,
            pattern
          )) {
            if (codeOwned.has(path)) continue;
            if (generated.has(path)) {
              console.warn(`[eldra] skipped ${path}: another route already generates this path`);
              continue;
            }
            generated.add(path);
            // What `useEldraSeo` reads for a catalog route: the record's own `seo` from the list
            // read (a category's and a collection's whole value, a product card's `noindex` and
            // `canonicalUrl`), then the route template's.
            addRoute(
              path,
              {
                lastmod: doc.updatedAt,
                seo: (doc as { seo?: unknown }).seo,
                templateSeo: template.data.seo,
              },
              (doc as { audience?: unknown }).audience
            );
          }
          continue;
        }
        let entriesPromise = entriesBySchema.get(schemaApiId);
        if (entriesPromise === undefined) {
          entriesPromise = listAllEntries(client, schemaApiId, locale);
          entriesBySchema.set(schemaApiId, entriesPromise);
        }
        for (const entry of await entriesPromise) {
          const path = buildDynamicRoutePath(pattern, entry.data[slugField]);
          if (path === null) {
            throw new Error(`@eldrajs/theme-nuxt: invalid route slug for template ${template.id}`);
          }
          if (codeOwned.has(path)) continue;
          if (generated.has(path)) {
            throw new Error(
              `@eldrajs/theme-nuxt: duplicate generated route ${JSON.stringify(path)}`
            );
          }
          generated.add(path);
          addRoute(
            path,
            {
              lastmod: entry.updatedAt,
              seo: entry.data.seo,
              templateSeo: template.data.seo,
            },
            entry.data.audience
          );
        }
      }
      // Code-owned pages are Nuxt's own routes: served at their exact path, in no other locale.
      for (const page of options.customPages ?? []) {
        if (/[:*]/.test(page.path) || generated.has(page.path)) continue;
        crawlRoutes.push({ path: page.path, codeOwned: true });
        // Its prices are the store's like any other page's, so it gets its copies too.
        pageRoutes.add(page.path);
      }
      // Every page once more per other currency (`./runtime/currencyPages.ts`). Only the HTML route
      // is added: Nuxt adds each copy's own `_payload.json` as it renders it.
      currencyCopiesAdded = false;
      if (currencyPlan !== null && currencyMode === 'copies') {
        if (!currencyPagesFit(pageRoutes.size, currencyPlan)) {
          console.warn(
            `[eldra] currency pages skipped: ${pageRoutes.size} pages in ${1 + currencyPlan.currencies.length} currencies would be more than ${CURRENCY_PAGES_MAX_PAGE_FILES} page files; pages are built in ${currencyPlan.defaultCurrency} once, and the site's router writes them in the visitor's currency`
          );
        } else {
          for (const route of pageRoutes) {
            for (const currency of currencyPlan.currencies) {
              ctx.routes.add(currencyCopyPath(currency, route));
            }
          }
          currencyCopiesAdded = true;
        }
      }
    });

    /**
     * The generated web manifest (`./runtime/siteIconAssets.ts`), filled in by the platform read at
     * the end of `setup()` and written into the static output by the `compiled` and
     * `prerender:done` hooks below. Empty when no icon is set or the read failed — then nothing is
     * written and no head tag was added, so the theme's own `public/` files are what ships.
     */
    let siteIconFiles: GeneratedIconFile[] = [];
    /** The live ids each prerendered page renders (`./runtime/liveIds.ts`), one build's worth. */
    const liveIds = createLiveIdsCollector();

    // Nitro's own `nitro:init` hook is real — Nuxt calls it internally — but
    // this version of @nuxt/schema does not declare it on NuxtHooks, so
    // `nuxt.hook` cannot infer a callback type for it. Type only the shape
    // this module actually uses and cast the registration, rather than take
    // a dependency on nitropack's types for one hook.
    (nuxt.hooks.hook as (name: 'nitro:init', callback: (nitro: NitroInitContext) => void) => void)(
      'nitro:init',
      (nitro) => {
        // Only `site.webmanifest` is written, and it replaces a same-named file from the theme's
        // own `public/`: the merchant's setting is the more specific one. The icon tags point at
        // media URLs, not files. Written on `compiled` too: `prerender:done` never fires for a
        // build with nothing to prerender, and the manifest tag must not point at a missing file.
        const writeSiteIconFiles = (publicDir: string) => {
          if (siteIconFiles.length === 0) return;
          mkdirSync(publicDir, { recursive: true });
          for (const file of siteIconFiles) writeFileSync(join(publicDir, file.name), file.data);
        };
        /**
         * `robots.txt` and `sitemap.xml`, once per build whichever of the two hooks fires (they
         * can both), and never over a file of the theme's own `public/` (`buildCrawlFiles`). Like
         * the icons, written on `compiled` as well: `prerender:done` does not fire for a build
         * with nothing to prerender.
         */
        const crawlLogged = new Set<string>();
        const writeCrawlFiles = (publicDir: string) => {
          const files = buildCrawlFiles({
            target: buildTarget === 'production' ? 'production' : 'preview',
            siteUrl: crawlSiteUrl,
            robotsExtra: crawlSetting?.robotsExtra,
            routes: crawlRoutes,
            routing: localeRouting,
            sitemap: options.sitemap,
            themePublicDir: resolve(nuxt.options.rootDir, nuxt.options.dir.public ?? 'public'),
            log: (message) => {
              if (crawlLogged.has(message)) return;
              crawlLogged.add(message);
              console.warn(message);
            },
          });
          if (files.length === 0) return;
          mkdirSync(publicDir, { recursive: true });
          for (const file of files) writeFileSync(join(publicDir, file.name), file.content);
        };
        /**
         * `_redirects`: the platform's rules first, then the theme's own `public/_redirects`
         * (`./runtime/redirects.ts`). Rebuilt from the theme's source file every time, so a
         * second write (both hooks can fire) never doubles the platform block. A failed read or
         * a site without rules leaves the theme's file, copied by Nitro, exactly as it was unless one of
         * its rules would match `/.eldra/manifest.json`, which is dropped with a warning.
         */
        const writeRedirects = (publicDir: string) => {
          const built = buildRedirectsFile(
            redirectsSetting?.rules ?? [],
            localeRouting,
            readThemeRedirects(resolve(nuxt.options.rootDir, nuxt.options.dir.public ?? 'public'))
          );
          for (const warning of built.warnings) {
            if (crawlLogged.has(warning)) continue;
            crawlLogged.add(warning);
            console.warn(warning);
          }
          if (built.content === null) return;
          mkdirSync(publicDir, { recursive: true });
          writeFileSync(join(publicDir, '_redirects'), built.content);
        };
        nitro.hooks.hook('compiled', () => {
          const { loads, hits } = prerenderMemoStats();
          if (loads + hits > 0) {
            // oxlint-disable-next-line no-console -- the build's one-line read count, no data
            console.info(`[eldra] prerender shared reads: ${loads} made, ${hits} avoided`);
          }
          const reads = prerenderReadCacheStats();
          if (reads.fetched + reads.hits > 0) {
            // oxlint-disable-next-line no-console -- the build's one-line read count, no data
            console.info(
              `[eldra] prerender read cache: ${reads.fetched} gateway reads, ${reads.hits} answered from the build's cache`
            );
          }
          writeSiteIconFiles(nitro.options.output.publicDir);
          writeCrawlFiles(nitro.options.output.publicDir);
          writeRedirects(nitro.options.output.publicDir);
          audiences.write(nitro.options.output.publicDir);
        });
        // One process is one build: start every prerender with an empty shared-read memo, and report
        // at its end how many reads it shared (counts only, no URL or content).
        nitro.hooks.hook('prerender:init', () => {
          clearPrerenderMemo();
          clearPrerenderReadCache();
          liveIds.clear();
        });
        // Every prerendered page's live value markers, for `.eldra/live-ids.json`.
        // A currency copy carries the same ids as its page: the router looks them up by the visitor's path.
        nitro.hooks.hook('prerender:generate', (route) => {
          if (route.error?.statusCode === 404 && addedNotFound.has(route.route)) {
            delete route.error;
            route.skip = true;
            return;
          }
          if (!route.route.startsWith(CURRENCY_PAGES_PREFIX)) liveIds.add(route);
        });
        nitro.hooks.hook('prerender:done', () => {
          const publicDir = nitro.options.output.publicDir;
          mkdirSync(publicDir, { recursive: true });
          copyGeneratedManifest(nuxt.options.rootDir, publicDir);
          writeNotFoundPages(publicDir, localeRouting);
          liveIds.write(publicDir);
          audiences.write(publicDir);
          // Re-generation can retain the prior static output: a build without copies removes the file.
          // One with no copies for the router to write (mode `router`, or copies over the budget)
          // says so with `copies: false` (WS-1943).
          const currencyPagesPath = join(publicDir, CURRENCY_PAGES_FILE);
          if (currencyPlan !== null && currencyMode !== 'off') {
            mkdirSync(join(publicDir, '.eldra'), { recursive: true });
            writeFileSync(
              currencyPagesPath,
              `${JSON.stringify(currencyPagesFile(currencyPlan, { copies: currencyCopiesAdded }))}\n`
            );
          } else {
            rmSync(currencyPagesPath, { force: true });
          }
          writeSiteIconFiles(publicDir);
          writeCrawlFiles(publicDir);
          writeRedirects(publicDir);
          const target = join(publicDir, '_headers');
          // Re-generation can retain the prior static output. Replace a previous
          // Eldra frame-ancestors value instead of leaving a second, stale policy.
          const existing = existsSync(target)
            ? readFileSync(target, 'utf8')
                .replace(/^\s*Content-Security-Policy:\s*frame-ancestors[^\r\n]*(?:\r?\n|$)/gim, '')
                .trimEnd() + '\n\n'
            : '';
          const ancestors = ["'self'", ...studioOrigins].join(' ');
          writeFileSync(
            target,
            `${existing}/*\n  Content-Security-Policy: frame-ancestors ${ancestors}\n`
          );
        });
      }
    );

    nuxt.options.app.head.meta = [
      ...(nuxt.options.app.head.meta ?? []),
      {
        name: 'eldra-theme-version',
        content: themeVersion(nuxt.options.rootDir),
      },
      {
        name: 'eldra-sdk-version',
        content: packageVersion(resolver.resolve('../package.json')),
      },
    ];

    // WS-2020: a prerendered page opened with a listing query (`?sort=…&price=…`) is marked before
    // it paints, so a listing draws skeletons rather than the unfiltered list it is about to replace
    // (`@eldrajs/theme-core/listing-query` holds the rule and the contract). First in the head and
    // inline: it has to run before the body paints, and it does nothing on a page without one.
    nuxt.options.app.head.script = [
      {
        key: 'eldra-listing-query',
        innerHTML: listingQueryHeadScript(),
        tagPosition: 'head',
        tagPriority: 'critical',
      },
      ...(nuxt.options.app.head.script ?? []),
    ];

    // `eldra-theme manifest` (`manifestOnly`) stops here: none of the platform reads below shapes
    // the manifest, and its dry run must make no gateway call.
    if (options.manifestOnly === true) return;

    // The store's currency and the organisation's locales, once per build — see
    // `./runtime/commerce.ts` for why they are read here and not in the browser, and why a failure
    // is a warning rather than a failed build. Awaited last, after every registration above, so one
    // gateway round trip cannot change what this module installs; the values land on the
    // runtime-config object written earlier, which Nitro does not read until the build itself
    // starts, and on `localeRouting`, which the prerender hook does not read until then either.
    //
    // There is no client when the site has no gateway credentials — the same site the
    // `prerender:routes` hook above warns about and prerenders "/" for.
    //
    // Four reads of one document, deliberately. Each is independently fail-soft — a currency the
    // gateway will not give up must not cost the site its locales, nor the other way round, nor
    // either of them the theme's own texts or its own design tokens — and one shared, memoised read
    // would make any one failure all four. It is four requests at build time, once.
    const platformClient =
      options.gatewayUrl === '' || options.orgId === ''
        ? null
        : createEldraCommerceClient({
            apiBaseUrl: options.gatewayUrl,
            orgId: options.orgId,
            siteId: siteId || undefined,
            retry: options.retry,
            // Not for `nuxi dev`: only a build claims the build bucket.
            buildToken: nuxt.options.dev ? undefined : buildToken || undefined,
          });
    // Named `platformMessages`, not `themeMessages`: `resolveSiteMessages`'s own first parameter
    // (one file over, in `./runtime/messages.ts`) is named `themeMessages` for the theme's own
    // manifest catalogue — a different thing from what this read answers (the platform's
    // overrides), and the two must not share a name across the call below.
    //
    // The site icons are a fifth read on the same terms. Only a static build (`nuxi generate`/
    // `build`) reads them: `nuxi dev` serves no generated files, so a tag for one would 404.
    //
    // The SEO setting is a sixth, also build-only (`nuxi dev` writes no head a crawler reads).
    //
    // The regional format is an eleventh, on the same terms as the locales (fail-soft, warns only
    // when the read itself failed). The store's amounts for price tokens are a twelfth, the same.
    let sellsNothing = false;
    const [
      commerce,
      locales,
      region,
      storeAmounts,
      platformMessages,
      platformDesign,
      platformSiteIcons,
      platformSeo,
      platformSiteProfile,
      platformCrawl,
      platformForms,
      platformRedirects,
      contractVersion,
    ] = await Promise.all([
      readStoreCommerce(platformClient, console.warn, () => {
        sellsNothing = true;
      }),
      readStoreLocales(platformClient),
      readStoreRegion(platformClient),
      readStoreAmounts(platformClient),
      readThemeMessages(platformClient),
      readDesignTokens(platformClient),
      nuxt.options.dev ? Promise.resolve(null) : readSiteIcons(platformClient),
      nuxt.options.dev ? Promise.resolve(null) : readSeo(platformClient),
      // The site profile is the eighth read, on the same terms (build-only, fail-soft).
      nuxt.options.dev ? Promise.resolve(null) : readSiteProfile(platformClient),
      // The crawl settings matter only to a production build: a preview build writes `Disallow: /`
      // and no sitemap whatever they say.
      nuxt.options.dev || buildTarget !== 'production'
        ? Promise.resolve(null)
        : readCrawlSettings(platformClient),
      // The form definitions the theme seeds or names, one independently fail-soft read each.
      // Build-only: `nuxi dev` has nothing to bake, and the storefront fetches them live there.
      nuxt.options.dev
        ? Promise.resolve({} as FormDefinitions)
        : readFormDefinitions(platformClient, [
            ...(resolveDeclared(options.formSeeds) ?? []).map((seed) => seed.key),
            ...(options.forms ?? []),
          ]),
      // The redirect rules are a tenth read on the same terms (build-only, fail-soft): they become
      // the platform block of the static output's `_redirects`.
      nuxt.options.dev ? Promise.resolve(null) : readRedirects(platformClient),
      // The web contract version, a thirteenth read; it fails quietly, as the theme then does what it
      // did for the platform before.
      readContractVersion(platformClient),
    ]);
    crawlSetting = platformCrawl;
    redirectsSetting = platformRedirects;
    // `ELDRA_SITE_URL` wins over the platform's production URL, so an operator can override it
    // for one build. The SEO runtime config follows, so a canonical and the hreflang set agree
    // with the sitemap on the origin.
    crawlSiteUrl = options.siteUrl || platformCrawl?.siteUrl || '';
    (nuxt.options.runtimeConfig.public.eldraSeo as { siteUrl: string }).siteUrl = crawlSiteUrl;
    const runtimeEldra = nuxt.options.runtimeConfig.public.eldra as {
      commerce: StoreCommerce | null;
      sellsNothing?: true;
      locales: StoreLocales | null;
      region: StoreRegion | null;
      storeAmounts: StoreAmounts | null;
      currencyPages: CurrencyPages | null;
      designTokens: ThemeDesignTokens | null;
      look?: string;
      siteProfile: ResolvedSiteProfile | null;
      forms: FormDefinitions;
      contractVersion: string | null;
    };
    runtimeEldra.contractVersion = contractVersion;
    runtimeEldra.commerce = commerce;
    if (sellsNothing) runtimeEldra.sellsNothing = true;
    runtimeEldra.locales = locales;
    runtimeEldra.region = region;
    runtimeEldra.storeAmounts = storeAmounts;
    currencyPlan = currencyMode === 'off' ? null : planCurrencyPages(commerce);
    // The app is told only of copies: a `router` build has none, and its pages start in the
    // currency the router wrote them in (`./runtime/currencyPagesPlugin.ts`).
    runtimeEldra.currencyPages = currencyMode === 'copies' ? currencyPlan : null;
    const looks = readThemeLooks(nuxt.options.rootDir);
    const look = resolveLook(looks, platformDesign === null ? options.look : platformDesign.look);
    if (platformDesign === null && options.look !== undefined && look !== options.look) {
      console.warn(
        `[eldra] this theme has no look "${options.look}"${look === null ? '' : `, drawing "${look}"`}`
      );
    }
    if (
      platformClient !== null &&
      platformDesign === null &&
      looks !== undefined &&
      look !== null
    ) {
      console.warn(unreadLookWarning(look, looks));
    }
    /** The tokens of a build that has no answer from the platform. */
    const ownTokens: NonNullable<EldraThemeOptions['resolveTokens']> = (tokens, manifestLooks) =>
      applyLookDesignTokens(tokens, manifestLooks?.looks.find(({ id }) => id === look)?.tokens);
    if (look !== null) {
      // In the document itself, and only in a theme with looks: every page, and the shell a page
      // without a prerender starts from, opens in its look.
      runtimeEldra.look = look;
      nuxt.options.app.head.htmlAttrs = {
        ...nuxt.options.app.head.htmlAttrs,
        [ELDRA_LOOK_ATTRIBUTE]: look,
      };
    }
    runtimeEldra.designTokens =
      platformDesign?.tokens ??
      (looks === undefined || look === looks.default
        ? null
        : ownTokens(readThemeTokens(nuxt.options.rootDir), looks));
    runtimeEldra.forms = platformForms;
    (
      nuxt.options.runtimeConfig.public.eldraSeo as {
        setting: SeoSetting | null;
      }
    ).setting = platformSeo;
    // The merchant's profile with its gaps filled: the site name, and the site icon's 512 px
    // rendering for the logo. Resolved (always an object), so a build whose read failed still
    // writes an `Organization` from what it knows.
    runtimeEldra.siteProfile = resolveSiteProfile(platformSiteProfile, {
      siteName: platformSeoName(platformSeo) || seoSiteName(nuxt.options.app.head.title) || '',
      iconLogoUrl: platformSiteIcons?.icons?.icon512 ?? null,
    });
    // Unset (`iconUrl: null`) and a failed read both leave `siteIconFiles` empty
    // and the head untouched: tags are added only when the platform answered with icons.
    const resolvedSiteIcons = resolveSiteIcons(platformSiteIcons, {
      siteName:
        platformSeoName(platformSeo) || siteName(nuxt.options.app.head.title, nuxt.options.rootDir),
      primaryToken:
        runtimeEldra.designTokens?.colors.primary?.value ?? themePrimaryToken(nuxt.options.rootDir),
    });
    const siteIcons =
      resolvedSiteIcons === null
        ? null
        : buildSiteIconOutput(resolvedSiteIcons, nuxt.options.app.baseURL);
    if (siteIcons !== null) {
      siteIconFiles = siteIcons.files;
      // The merchant's icons replace the theme's configured ones rather than sit beside them:
      // Unhead keeps links with different hrefs, and a browser would pick between the two.
      const replacedRels = new Set(['icon', 'shortcut icon', 'apple-touch-icon', 'manifest']);
      const generatesThemeColor = siteIcons.meta.some((tag) => tag.name === 'theme-color');
      nuxt.options.app.head.link = [
        ...(nuxt.options.app.head.link ?? []).filter(
          (tag) => !replacedRels.has(String((tag as { rel?: unknown }).rel ?? '').toLowerCase())
        ),
        ...(siteIcons.link as unknown as NonNullable<typeof nuxt.options.app.head.link>),
      ];
      nuxt.options.app.head.meta = [
        ...(nuxt.options.app.head.meta ?? []).filter(
          (tag) =>
            !generatesThemeColor ||
            String((tag as { name?: unknown }).name ?? '').toLowerCase() !== 'theme-color'
        ),
        ...(siteIcons.meta as unknown as NonNullable<typeof nuxt.options.app.head.meta>),
      ];
    }
    localeRouting = resolveLocaleRouting(locales, options.locale);
    // Merge over the manifest's own messages (resolved over `locales` — the organisation's own
    // locales, falling back to the theme's own when they are unknown) only now that both reads
    // have settled; see `themeOptions`'s own declaration for why mutating it here still reaches
    // the plugin's `virtual:eldra/messages` content.
    themeOptions.resolveMessages = (manifestMessages) =>
      resolveSiteMessages(manifestMessages, platformMessages, locales);
    // Same idea for `virtual:eldra/tokens.css`: the platform's resolved catalog (the theme's own
    // tokens with the site's overrides already applied) wins outright when the read succeeded —
    // unlike messages, there is nothing to merge per key, the platform's `resolved` field already
    // **is** the whole catalog — falling back to the manifest's own tokens, normalized exactly as a
    // credential-less build already does, when it did not.
    // Those have the look's values in them, which the theme's own get here.
    themeOptions.resolveTokens = (manifestTokens, manifestLooks) =>
      platformDesign?.tokens ?? ownTokens(manifestTokens, manifestLooks);
  },
});

export default eldraModule;

async function listPageEntries(
  client: EldraClient,
  schemaApiId: string,
  locale?: string
): Promise<EntryDoc[]> {
  try {
    return await listAllEntries(client, schemaApiId, locale);
  } catch (error) {
    // An organisation's page schema is installed by its first deploy, from this build's own
    // manifest: a first build (an Eldra Sandbox build of a newly connected repository) runs before
    // it exists. No page schema means no builder pages yet, not a broken build (WS-1536).
    if (error instanceof EldraClientError && error.status === 404) {
      console.warn(
        `[eldra] no "${schemaApiId}" schema yet: building the theme's own routes only; ` +
          'the deploy installs the schema and its starting pages'
      );
      return [];
    }
    throw error;
  }
}

async function listRouteTemplateEntries(
  client: EldraClient,
  schemaApiId: string,
  locale?: string
): Promise<EntryDoc[]> {
  try {
    return await listAllEntries(client, schemaApiId, locale);
  } catch (error) {
    // Sites created before dynamic pages do not have this system schema until
    // their first I11 manifest ingest. Treat that upgrade-only state as an
    // empty catalog so generation can produce the artifact that repairs it.
    if (error instanceof EldraClientError && error.status === 404) return [];
    throw error;
  }
}

function routeString(value: unknown): string {
  return typeof value === 'string' ? stripStega(value).trim() : '';
}

function validateStudioOrigins(origins: string[]): string[] {
  if (origins.length === 0) throw new Error('@eldrajs/theme-nuxt: studioOrigins must not be empty');
  return origins.map((origin) => {
    if (/^https:\/\/(?:\*\.)?[a-z0-9.-]+(?::\d+)?$/i.test(origin)) return origin;
    if (/^http:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?$/i.test(origin)) return origin;
    throw new Error(`@eldrajs/theme-nuxt: invalid Studio origin "${origin}"`);
  });
}

function themeVersion(rootDir: string): string {
  return packageVersion(join(rootDir, 'package.json'));
}

function packageVersion(path: string): string {
  try {
    const pkg = JSON.parse(readFileSync(path, 'utf8')) as { version?: unknown };
    return typeof pkg.version === 'string' ? pkg.version : '0.0.0';
  } catch {
    return '0.0.0';
  }
}

/**
 * The site name SEO titles fall back to: the theme's `app.head.title` only. Never the npm package
 * name (`starter-nuxt` is not a shop name); with none, titles are the bare page title and the
 * platform's own `site.name` (when the merchant or Core sets one) still wins.
 */
function platformSeoName(setting: SeoSetting | null): string {
  return setting?.site.name?.trim() ?? '';
}

function seoSiteName(title: unknown): string {
  return typeof title === 'string' ? title.trim() : '';
}

function siteName(title: unknown, rootDir: string): string | null {
  if (typeof title === 'string' && title.trim() !== '') return title;
  try {
    const pkg = JSON.parse(readFileSync(join(rootDir, 'package.json'), 'utf8')) as {
      name?: unknown;
    };
    return typeof pkg.name === 'string' ? pkg.name.replace(/^@[^/]+\//, '') : null;
  } catch {
    return null;
  }
}

/** The theme's own primary colour, for a build whose platform design-token read failed. */
function themePrimaryToken(rootDir: string): string | null {
  try {
    return readThemeTokens(rootDir).colors.primary?.value ?? null;
  } catch {
    return null;
  }
}

/** The theme's own `tokens.json`, as it is before a scan. */
function readThemeTokens(rootDir: string): ThemeDesignTokens {
  const path = join(rootDir, 'tokens.json');
  return normalizeThemeDesignTokens(
    existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : { colors: {} }
  );
}

function copyGeneratedManifest(rootDir: string, publicDir: string): void {
  const sourceDir = join(rootDir, '.eldra');
  const sourceManifest = join(sourceDir, 'manifest.json');
  if (!existsSync(sourceManifest)) {
    throw new Error('@eldrajs/theme-nuxt: generated .eldra/manifest.json is missing');
  }
  const targetDir = join(publicDir, '.eldra');
  mkdirSync(targetDir, { recursive: true });
  copyFileSync(sourceManifest, join(targetDir, 'manifest.json'));
  const previews = join(sourceDir, 'previews');
  if (existsSync(previews)) cpSync(previews, join(targetDir, 'previews'), { recursive: true });
}
