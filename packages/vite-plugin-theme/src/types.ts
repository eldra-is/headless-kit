import type { LookDesignTokens, ThemeDesignTokens } from '@eldrajs/theme-core/design-tokens';
import type { LayoutBreakpoints } from '@eldrajs/theme-core/layout';

export interface ManifestRoute {
  pattern: string;
  kind: 'page' | 'entry';
  schemaApiId?: string;
  field?: string;
}

export interface DeclaredThemeCodePage {
  path: string;
  title: string;
  description?: string;
}

/** The three catalog ids a route template may name instead of a CMS schema,
 * plus the home seed. `catalog:product` / `catalog:collection` /
 * `catalog:category` are reserved ids resolved against the catalog at render
 * time, not CMS schemas. */
export type TemplateSeedSchemaApiId =
  | 'catalog:product'
  | 'catalog:collection'
  | 'catalog:category'
  | 'home';

/** A seed's other target: a static site **Page** at `/<slug>`, rather than a
 * route template. A seed names one or the other — `schemaApiId`/`routePattern`
 * for a template, `page` for a page — never both. */
export interface PageSeedTarget {
  /** The page's own slug, the whole path it serves (`cart` -> `/cart`). The
   * pattern is the platform's own slug rule, so the scan refuses what the
   * deploy would refuse. */
  slug: string;
}

/** A page seed's block as a theme declares it: the block it is an instance of
 * and the data it is seeded with, plus whether the node Core creates for it is
 * locked. A page seed carries no node ids — it declares no layout, so there is
 * nothing for an id to be referenced from, and Core mints the nodes itself. */
export interface DeclaredPageSeedBlock {
  apiId: string;
  data: Record<string, unknown>;
  /**
   * `true` makes the layout node Core creates **locked**: the author may
   * reorder it and edit its fields, but not delete it or move it out of the
   * page root. It is how a page whose whole purpose is one block — a cart, a
   * search results page — cannot lose that block. Only a page seed's blocks
   * may carry it; a route template's blocks may not.
   */
  required?: true;
}

/** A page seed's placement of one of the site's two shared regions, in the
 * page's block order. It carries no data: the block behind the region is
 * `templateRoles`, and Core resolves the placement to the site's own reusable
 * component, so every seeded page shares one header and one footer. */
export interface DeclaredPageSeedRegion {
  role: 'header' | 'footer';
}

/** One entry of a page seed's ordered block list. */
export type DeclaredPageSeedEntry = DeclaredPageSeedBlock | DeclaredPageSeedRegion;

/** A page seed's block as the manifest carries it. `type` is the block's
 * `apiId`; the key is named for the layout node Core creates from it. */
export interface ManifestPageSeedBlock {
  type: string;
  data: Record<string, unknown>;
  /** Emitted only when the theme declared it, so a seed of ordinary blocks
   * keeps emitting the shape it would have had without this key. */
  required?: true;
}

/** A shared region's placement as the manifest carries it: the reserved types
 * `@header` and `@footer`, which cannot collide with a block apiId. */
export interface ManifestPageSeedRegion {
  type: '@header' | '@footer';
}

/** One entry of the emitted `blocks` array, which **is** the page in document
 * order: Core synthesises the one-column layout from it. */
export type ManifestPageSeedEntry = ManifestPageSeedBlock | ManifestPageSeedRegion;

/** A static site page the theme seeds, as the manifest carries it: Core creates
 * the Page (published, at `/<slug>`) on deploy when the organization has no
 * page with that slug, lays its blocks out in one column in this order, and
 * locks every `required` one. */
export interface ManifestPageSeed {
  slug: string;
  title: string;
  /** The title by language, beside `title`: the site gets the one in its main language. */
  titles?: Record<string, string>;
  blocks: ManifestPageSeedEntry[];
  /** Who may see the page; emitted only when it is not everyone, so a seed for
   * everyone keeps the shape it had before audiences existed. */
  audience?: PageSeedAudience;
}

/** Who may see a page: everyone (the default), signed-out visitors or signed-in
 * ones, a signed-in page optionally narrowed to business customers. A theme
 * cannot name an organisation's price lists, so a seed never narrows by them;
 * the merchant does that in Studio. */
export interface PageSeedAudience {
  audience: 'EVERYONE' | 'SIGNED_OUT' | 'SIGNED_IN';
  customerType?: 'COMPANY';
}

export interface ManifestTemplateSeedBlock {
  id: string;
  apiId: string;
  data: Record<string, unknown>;
}

/** A seed block as a theme declares it: the manifest shape plus the optional
 * template bindings that belong to the block's *node* in the seed's layout —
 * how a catalog-backed template fills the block in from the object the route
 * resolved (`{ currentTitle: '{{ title }}' }`), rather than pinning one
 * product or collection into the seed data. Both are keyed by a target path
 * into the block's own fields. */
export interface DeclaredTemplateSeedBlock extends ManifestTemplateSeedBlock {
  /** Text templates: `{{ path }}` tokens resolved against the routed entry. */
  templates?: Record<string, string>;
  /** Whole-value bindings: a path on the routed entry, copied into the field. */
  bindings?: Record<string, string>;
}

/** A reusable component named by the role it fills rather than by id: the theme
 * cannot know a site's component ids, so the role is resolved on deploy. */
export interface TemplateSeedReusableNode {
  id: string;
  type: 'reusable';
  role: 'header' | 'footer';
}

export interface TemplateSeedBlockNode {
  id: string;
  type: 'block';
  /** The id of one of the seed's own `blocks[]`, not a CMS entry id. */
  entryId: string;
  /** Carried over from the seed block that declared them. Emitted only when
   * the block declared any, so a seed without bindings keeps emitting the node
   * an older Core already accepts. */
  templates?: Record<string, string>;
  bindings?: Record<string, string>;
}

export type TemplateSeedLayoutNode = TemplateSeedReusableNode | TemplateSeedBlockNode;

/** A single column of role and block nodes — the only layout shape a seed may
 * take, so what ships is exactly what the deploy decodes. */
export interface TemplateSeedLayout {
  version: 1;
  root: {
    id: string;
    type: 'flex';
    layout: { direction: { normal: 'column' } };
    children: TemplateSeedLayoutNode[];
  };
}

/** A template seed as it is emitted to the manifest: a layout is always
 * present, and the declaration-only `header`/`footer` switches are gone. */
export interface ManifestTemplateSeed {
  routePattern: string;
  schemaApiId: TemplateSeedSchemaApiId;
  title: string;
  blocks: ManifestTemplateSeedBlock[];
  layout: TemplateSeedLayout;
}

/** The block data behind the `header`/`footer` roles a template seed's layout
 * may reference: the theme block and the data instance a site's reusable
 * header/footer component is seeded from on first deploy. Required whenever
 * any declared template seed's layout places that role. */
export interface ManifestTemplateRoles {
  header?: { apiId: string; data: Record<string, unknown> };
  footer?: { apiId: string; data: Record<string, unknown> };
}

/** A static page seed as a theme declares it: a title, the slug the page is
 * created at, and the page's content in document order — blocks, and the
 * placements of the site's shared header and footer among them. There is no
 * `layout`: the list **is** the page, and Core lays it out in one column. */
export interface DeclaredPageSeed {
  page: PageSeedTarget;
  title: string;
  /** The title per locale tag, for a site in several languages (contract 6.65.0). Languages the site
   * does not have are left out. */
  titles?: Record<string, string>;
  blocks: DeclaredPageSeedEntry[];
  /** Who may see the page; absent is everyone. */
  audience?: PageSeedAudience;
}

/** One entry of a theme's `templates` option: a route-template (or home) seed,
 * or a static page seed. The two are told apart by the target they name. */
export type DeclaredSeed = DeclaredTemplateSeed | DeclaredPageSeed;

/** A template seed as a theme declares it. */
export interface DeclaredTemplateSeed {
  routePattern: string;
  schemaApiId: TemplateSeedSchemaApiId;
  title: string;
  blocks: DeclaredTemplateSeedBlock[];
  /** Omit to get a column of the blocks in order, framed by the roles below. */
  layout?: TemplateSeedLayout;
  /** Place the header role before the blocks (default true). Scanner input
   * only — never emitted to the manifest. */
  header?: boolean;
  /** Place the footer role after the blocks (default true). Scanner input
   * only — never emitted to the manifest. */
  footer?: boolean;
}

/**
 * Conditional visibility for a block field: the field is shown to an author
 * only while the named sibling holds one of `in`'s values. `field` names a
 * sibling in the *same* field set — top level, or the same composite / list
 * item — which must be a `select`, `bool` or `string` field carrying no
 * `showWhen` of its own (conditions do not chain).
 *
 * `equals` is sugar for a single-entry `in`; the scanner normalizes it away, so
 * a manifest always carries `in`. Visibility is authoring UX, not storage:
 * adding, changing or removing it is never a breaking field change and never
 * needs a version bump.
 */
export interface BlockFieldShowWhen {
  field: string;
  in?: string[];
  equals?: string;
}

/** What a `link` field's value points at. Six are destinations; `none` is a
 * heading — a row that groups the links under it and goes nowhere itself, which
 * is the only shape a mega-menu column heading has. Core validates a stored
 * value against the same seven. */
export type LinkKind = 'product' | 'collection' | 'category' | 'entry' | 'page' | 'url' | 'none';

/** The whole metadata surface a `link` field may declare. Core's field
 * registry allows exactly these three keys on the type and refuses any other,
 * so a block declaring more is refused at ingest rather than at render. */
export interface BlockFieldLinkMetadata {
  /** The kinds an author may pick from; every kind when absent. */
  kinds?: LinkKind[];
  /** Restricts `kind: "entry"` to entries of the named schemas. */
  allowedEntrySchemaApiIds?: string[];
  /** Author this link as a tree. `true` is a link with one level of children
   * (depth 2, no sections, no cards); an object declares the menu's depth,
   * sections and cards. Declared on the link itself, a top-level link or a
   * `list`'s item (a `list` may declare only `allowedSchemas` and `item`).
   * The scanner accepts `tree` and `sections` on a nested link too, but Core
   * projects only a top-level link and a top-level list's link item for a
   * public read; a nested link is served as stored. Only `cards` is refused
   * below the top level. */
  tree?: boolean | EldraLinkTree;
}

/** The menu a theme declares for a `link` field, spelled with Core's own JSON
 * keys (`LinkTreeDecl`). `{}` means the same as `true`. */
export interface EldraLinkTree {
  /** How many levels the editor offers: 1 (links only) or 2 (a link and one
   * level under it). Defaults to 2; `sections` and `cards` need 2. */
  depth?: 1 | 2;
  /** Grouped columns under a top-level link. */
  sections?: EldraLinkTreeSections;
  /** Promotional cards a top-level link may carry. Allowed only on a top-level
   * link field or the link item of a top-level list. */
  cards?: EldraLinkTreeCards;
}

export interface EldraLinkTreeSections {
  /** Most sections one link may have; at least 1. */
  max: number;
  /** A section may have a heading that is itself a link. */
  headingLink?: boolean;
  /** A section may end with a "see all" link. */
  seeAll?: boolean;
}

export interface EldraLinkTreeCards {
  /** The link kinds a card may be; every kind the field offers when absent.
   * Must be within the field's `kinds`. */
  kinds?: LinkKind[];
  /** Most cards per section, or per link without sections; at least 1. */
  max: number;
  /** The image's `width:height`, such as `4:5` or `16:9`. */
  aspect?: string;
  /** An author may upload a card's own image. Required when cards may be a
   * page, entry, url or category, which have no picture of their own. */
  customImage?: boolean;
}

export interface BlockField {
  fieldId: string;
  name: string;
  type: string;
  groupId?: string;
  isTitle?: boolean;
  localized?: boolean;
  /**
   * Whether a merchant may insert price tokens here (WS-1474). Core allows them in every
   * `string`/`text`/`rich-text` field of a theme block; `false` opts one out — a URL, a code, an
   * id, anything a written price would break. Only on those three types.
   */
  allowPrices?: boolean;
  default?: unknown;
  description?: string;
  helpText?: string;
  validators?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
  /** Show this field only while a sibling holds one of the listed values. */
  showWhen?: BlockFieldShowWhen;
  /** `reference` fields only. A relation must name at least one target
   * (`allowedTagIds`, `allowProducts` or `allowCollections`); `allowedSchemaIds`
   * stays refused, because schema ids are not portable across organizations
   * while products and collections are catalog objects every organization has. */
  relation?: {
    allowedTagIds?: string[];
    allowProducts?: boolean;
    allowCollections?: boolean;
    multiple?: boolean;
  };
}

export interface BlockSlotDefinition {
  id: string; // ^[a-z][a-z0-9-]{0,47}$
  label: string; // 1..80 Unicode scalar values
  description?: string; // ≤240
  minItems?: 0; // v1: only 0 allowed
  maxItems: number; // 1..20
  allowedBlockApiIds?: string[]; // unique, ≤50
}

/** One field's values converted into a `link` field's on deploy. `from` is read
 * and `to` is written; `from` is never deleted, so the engine's ordinary
 * retirement pass stashes it as `<from>__v<previousVersion>` and anything the
 * old shape carried and a link cannot hold stays readable. */
export interface BlockMigrationLinkConversion {
  /** The field read, as the previous local manifest names it. */
  from: string;
  /** The `link` field written — or the `list` of links, for `shape: "list"`. */
  to: string;
  /** What `from` was: a string holding an href, or a list of composites. */
  shape: 'string' | 'list';
  /** The child (or, for `shape: "string"`, the sibling field) holding the label. */
  label?: string;
  /** `shape: "list"` only: the child holding the href. */
  url?: string;
  /** `shape: "list"` only: the child holding the column heading. */
  group?: string;
  /**
   * `shape: "list"` only: the child list holding the nested links, and the key
   * names those nested rows use. They are named separately because the row
   * above rarely uses the same ones — a footer column is `{title, links[]}`
   * while each link under it is `{label, href}`. Each name falls back to the
   * step's own when it is left out.
   */
  children?: {
    from: string;
    label?: string;
    url?: string;
    group?: string;
  };
}

/** One link field whose rows' children are grouped into sections on deploy:
 * each row's children are partitioned on their `group` text, in first-seen
 * order, into `sections` (children with no group form one section with no
 * heading), and the row keeps `sections` instead of `children`. `field` names
 * a top-level `link` field, or a `list` of links, and the block must declare
 * `tree.sections` on that link. It runs after the same deploy's `convertToLink`
 * conversions, which are what write the `group` it reads. */
export interface BlockMigrationGroupsToSections {
  field: string;
}

export interface BlockMigration {
  version: number;
  /** Optional: a step may carry only conversions. A step must declare at least
   * one of `renames`, `convertToLink` and `groupsToSections`. */
  renames?: Array<{ from: string; to: string }>;
  convertToLink?: BlockMigrationLinkConversion[];
  groupsToSections?: BlockMigrationGroupsToSections[];
}

export interface BlockDefinition {
  apiId: string;
  name: string;
  description?: string;
  icon?: string;
  category?: string;
  version: number;
  fields: BlockField[];
  groups?: Array<{ groupId: string; name: string; defaultOpen?: boolean }>;
  slots?: BlockSlotDefinition[];
  migrations?: BlockMigration[];
}

export interface ThemeManifest {
  /** 2: `theme.id` is required. There is no v1 reader. */
  manifestVersion: 2;
  theme: {
    /** The theme's stable id (`package.json` `eldra.themeId`); Core stores the theme's
     * block schemas as `<id>:<blockApiId>`. Block apiIds in this manifest stay bare. */
    id: string;
    name: string;
    version: string;
    framework: string;
    sdk: { core: string; vitePlugin: string };
  };
  blocks: Array<
    Record<string, unknown> & {
      mock: Record<string, unknown>;
      previewImage: string | null;
    }
  >;
  routes: ManifestRoute[];
  customPages: DeclaredThemeCodePage[];
  /** Default templates the site is seeded with on its first deploy. Absent
   * rather than empty when the theme declares none, so a theme that seeds
   * nothing keeps emitting the manifest an older Core already accepts. */
  templates?: ManifestTemplateSeed[];
  /** The block data behind the `header`/`footer` roles a declared template
   * seed's layout references. Absent rather than empty when the theme
   * declares no roles, for the same reason `templates` is absent when empty. */
  templateRoles?: ManifestTemplateRoles;
  /** The static Pages the site is seeded with, `/<slug>` each. The home page
   * is **not** one of them: it keeps being the `templates` entry it has always
   * been, which Core maps to a Page itself, so this manifest's home seed is
   * byte-identical to the one themes have always emitted. Absent rather than
   * empty when the theme seeds no pages, for the same reason `templates` is. */
  pageSeeds?: ManifestPageSeed[];
  /** The forms the site is created with (`/site/v1/forms/{key}` serves them). Absent rather than
   * empty when the theme seeds none, for the same reason `templates` is. */
  formSeeds?: ManifestFormSeed[];
  /** The data types (a prescription, a pet) the shop asks its buyers for, created by Core when the key is absent
   * and refreshed while the merchant has not edited them. Absent rather than empty when the theme seeds none, so
   * the manifest stays the shape an older Core accepts. */
  dataTypeSeeds?: ManifestDataTypeSeed[];
  tokens: ThemeDesignTokens | LegacyThemeTokens;
  /** The theme's looks (`looks.json`). Absent when it has none, so the manifest stays the shape an
   *  older Core accepts. */
  looks?: ManifestLooks;
  /** The theme's own message catalogue, read from `i18n/<tag>.json` and
   *  flattened to dotted keys. Absent rather than empty when the theme ships
   *  no `i18n/` directory, so a theme that declares no texts keeps emitting
   *  the manifest shape an older Core already accepts. */
  messages?: ThemeMessages;
  /** What the theme's runtime can do that Studio has to know before it offers it — see
   *  `ThemeManifestCapabilities`. Absent rather than empty when the runtime declares none, so the
   *  manifest stays the shape an older Core accepts. */
  capabilities?: ThemeManifestCapabilities;
  // No `breakpoints` field here: this type is exactly what is persisted to
  // disk and uploaded (`.eldra/manifest.json`), and Core's ingest validates
  // that file strictly — an unrecognized top-level key is rejected outright.
  // The resolved breakpoints reach the runtime through `ScanResult.breakpoints`
  // and the separate `virtual:eldra/breakpoints` module instead; see plugin.ts.
}

/**
 * Features of the theme's **runtime** (the framework wrapper the theme is built with, not the
 * theme's own code) that Studio offers only to a deployment that has them. Each is a version
 * number, so a later, incompatible form can be told apart.
 *
 *  * `draftPreview: 1` — the theme renders a draft preview session (WS-1293): on the preview
 *    router's session host it reads drafts through the router's same-origin proxy, covers the
 *    published prerender until the draft is on screen, and shows a notice, never the published
 *    page, when the session is refused. Studio disables Preview for a deployment without it.
 *
 *  * `liveValues: 1` — the build writes `.eldra/live-ids.json`, the records whose live value
 *    markers (`data-eldra-live`, `@eldrajs/sdk/live`) each prerendered route renders (WS-1525),
 *    so a router can swap in current prices and stock at serve time.
 *
 * Declared by the framework wrapper through `EldraThemeOptions.capabilities`, never by a theme.
 */
export interface ThemeManifestCapabilities {
  draftPreview?: 1;
  liveValues?: 1;
}

/**
 * The ways one theme can appear: the same pages, blocks, content and reading order, with other sizes,
 * spacing, panel colours or another place for the header.
 */
export interface ManifestLooks {
  /** The look of a site that never chose one. `tokens.json` has its values. */
  default: string;
  /** Two to four. */
  looks: ManifestLook[];
}

export interface ManifestLook {
  /** `^[a-z][a-z0-9-]{0,30}$`; `data-eldra-look` on `<html>`, and stored with the site. */
  id: string;
  /** What the merchant picks by, in each language, e.g. `{ 'is-IS': 'Rólegt', 'en-US': 'Calm' }`. */
  name: Record<string, string>;
  description: Record<string, string>;
  /** The design tokens this look gives another value; never on the default look. */
  tokens?: LookDesignTokens;
}

export interface LegacyThemeTokens {
  colors: Record<string, string>;
  fonts: Record<string, string>;
  spacing: Record<string, string>;
}

/** The theme's own message catalogue — `i18n/<tag>.json`, flattened to dotted
 *  keys. `defaultLocale` is the locale whose key set every other locale's keys
 *  must be a subset of; see `ThemeManifest['messages']` for why it is absent
 *  rather than present-but-empty when the theme ships none. */
export interface ThemeMessages {
  defaultLocale: string;
  locales: Record<string, Record<string, string>>;
}

export interface ScanResult {
  manifest: ThemeManifest | null;
  blockDirs: Record<string, string>;
  errors: string[];
  /** The theme's own tablet/normal layout breakpoints — resolved and
   * validated (defaults, 768/1024, when the theme configured none or
   * something invalid; see @eldrajs/theme-core's resolveLayoutBreakpoints).
   * Deliberately outside `ThemeManifest`: build-time-only, carried to the
   * runtime through `virtual:eldra/breakpoints`, never written to
   * `.eldra/manifest.json`. Always resolved, independent of `errors`. */
  breakpoints: LayoutBreakpoints;
}

/**
 * The field types a seeded form field may take: the WS-386 set (`text`, `email`, `phone`,
 * `textarea`, `select`, `checkbox`, `consent`, `number`, `url`), exactly what Core accepts. `consent` is a checkbox
 * whose value is a boolean and whose `required` means it must be checked.
 */
export type ManifestFormSeedFieldType =
  | 'text'
  | 'email'
  | 'phone'
  | 'textarea'
  | 'select'
  | 'checkbox'
  | 'consent'
  | 'number'
  | 'url'
  | 'date';

export interface ManifestFormSeedField {
  id: string;
  type: ManifestFormSeedFieldType;
  required: boolean;
  /** One entry per locale tag, e.g. `{ 'en-US': 'Email', 'is-IS': 'Netfang' }`. */
  label: Record<string, string>;
  placeholder?: Record<string, string>;
  /** A sentence under the field, per locale. */
  helpText?: Record<string, string>;
  /** What the field starts on: the address's `?<id>=value`, or the title of the page the form is on. */
  prefill?: 'query' | 'pageTitle';
  /** A `select` field's options; absent on every other type. */
  options?: Array<{ value: string; label: Record<string, string> }>;
  validation?: {
    minLength?: number;
    maxLength?: number;
    pattern?: string;
    /** A `number` field's limits. */
    min?: number;
    max?: number;
    /** The earliest day a `date` field takes: `today` or `YYYY-MM-DD`. */
    earliest?: string;
    /** The id of another `date` field this day may not be before. */
    onOrAfter?: string;
  };
}

/**
 * A form the site is created with (`formSeeds` in the manifest). Core creates it only when the
 * key is absent; a seeded form the merchant never edited is refreshed on a theme version bump.
 */
export interface ManifestFormSeed {
  key: string;
  name: string;
  fields: ManifestFormSeedField[];
  actions: {
    /** Email the merchant's notification recipients on every submission. */
    notify: boolean;
    /** Email the visitor a copy (needs an email field). */
    confirm: boolean;
    /** Subscribe the visitor's email to a list, double opt-in (needs an email field). */
    subscribe?: {
      list: string;
      /**
       * The consent sentence shown beside the submit button, per locale, with a `{shop}`
       * placeholder Core replaces with the shop name. It is sent to marketing as the proof of
       * consent. Plain text, at most 500 characters per locale. Left out, Core fills in its
       * platform default on create, so a seed without it keeps working.
       */
      consentText?: Record<string, string>;
    };
  };
  success: { message: Record<string, string>; redirect?: Record<string, string> };
}

/** What a theme declares; the same shape, validated by `validateFormSeeds` into `ManifestFormSeed`. */
export type DeclaredFormSeed = ManifestFormSeed;

/** A data type field's type, exactly what Core accepts. */
export type ManifestDataTypeFieldType =
  | 'TEXT'
  | 'LONG_TEXT'
  | 'NUMBER'
  | 'DECIMAL'
  | 'SINGLE_CHOICE'
  | 'MULTIPLE_CHOICE'
  | 'DATE'
  | 'YES_NO';

/** Where a data type may be asked for: on an order line, as an account's saved entries, at sign-up. */
export type ManifestDataTypeUse = 'PRODUCTS' | 'ACCOUNTS' | 'REGISTRATION';

export interface ManifestDataTypeField {
  /** `^[a-z][a-z0-9_]{0,39}$`, the value's key. */
  key: string;
  type: ManifestDataTypeFieldType;
  required: boolean;
  /** Health or other private data: Core stores it encrypted, never logs it and hides it in Studio behind Show. */
  sensitive: boolean;
  retired?: boolean;
  /** One entry per locale tag, e.g. `{ 'is-IS': 'Kúla', 'en-US': 'Sphere' }`. */
  label: Record<string, string>;
  help?: Record<string, string>;
  /** A choice field's answers; absent on every other type. */
  options?: Array<{ key: string; label: Record<string, string> }>;
  /** A text's length and pattern (RE2, matched whole), a number's value, how many choices a multiple choice takes. */
  validation?: { min?: number; max?: number; pattern?: string };
}

/**
 * A data type the site's organisation is given (`dataTypeSeeds` in the manifest): something the shop asks its buyers
 * for, such as an optician's prescription. Core's customer-service creates it only when the key is absent and refreshes
 * it while the merchant has not edited it.
 */
export interface ManifestDataTypeSeed {
  /** `^[a-z][a-z0-9_-]{0,39}$`, fixed once the type exists. */
  key: string;
  name: Record<string, string>;
  usedOn: ManifestDataTypeUse[];
  /** How many entries an account may hold; one when absent. */
  entries?: 'ONE' | 'MANY';
  fields: ManifestDataTypeField[];
}

/** What a theme declares; the same shape, validated by `validateDataTypeSeeds` into `ManifestDataTypeSeed`. */
export type DeclaredDataTypeSeed = ManifestDataTypeSeed;

export interface ScanOptions {
  /** Last validated local manifest, advisory only; Core owns installed history. */
  previousManifest?: ThemeManifest;
  themeDir: string;
  framework?: string;
  routes?: ManifestRoute[];
  customPages?: DeclaredThemeCodePage[];
  /** The seeds a site is created with: route templates (at most 32) and static
   * pages (at most 16). */
  templates?: DeclaredSeed[];
  /** The block data behind the `header`/`footer` roles the declared
   * `templates` layouts may reference. Required for a role once any template
   * seed's layout places it. */
  templateRoles?: ManifestTemplateRoles;
  /** The forms a site is created with; see `ManifestFormSeed`. */
  formSeeds?: DeclaredFormSeed[];
  /** The data types the organisation is given; see `ManifestDataTypeSeed`. */
  dataTypeSeeds?: DeclaredDataTypeSeed[];
  /** The runtime's capabilities; see `ThemeManifestCapabilities`. */
  capabilities?: ThemeManifestCapabilities;
  /** The theme's raw, as-configured breakpoints — validated and defaulted
   * into the manifest's `breakpoints` by resolveLayoutBreakpoints (Core),
   * not here. */
  breakpoints?: LayoutBreakpoints;
}

/**
 * A declared value, or a function that returns it. A function is called on **every** scan — the
 * first one and each rescan a dev server makes on a theme file change — so a long-running Vite or
 * Storybook dev server writes `.eldra/manifest.json` from the seeds as they are on disk now, rather
 * than from a value captured when its config was loaded. A plain value is used as given, every time.
 */
export type DeclaredValue<T> = T | (() => T);

export interface EldraThemeOptions {
  framework?: string;
  /** The runtime's capabilities, set by a framework wrapper; see `ThemeManifestCapabilities`. */
  capabilities?: ThemeManifestCapabilities;
  routes?: ManifestRoute[];
  customPages?: DeclaredThemeCodePage[];
  /** The seeds a site is created with on its first deploy: the route templates
   * a merchant gets without building anything (the product and collection
   * pages, the home page), at most 32, and the static **page** seeds beside them
   * (`{ page: { slug }, title, blocks }`), at most 16 — a page at
   * `/<slug>` whose `required` blocks the author cannot delete. A seed is
   * ignored once the site has a template for its pattern, or a page with its
   * slug, so a merchant's edits are never overwritten. */
  templates?: DeclaredValue<DeclaredSeed[]>;
  /** The block data behind the `header`/`footer` roles the declared
   * `templates` layouts may reference. Required for a role once any template
   * seed's layout places it. */
  templateRoles?: DeclaredValue<ManifestTemplateRoles>;
  /** The forms a site is created with on its first deploy (at most 8): fields with a label per
   * locale, and which of notify/confirm/subscribe a submission triggers. Never overwrites a
   * form the merchant has edited. */
  formSeeds?: DeclaredValue<DeclaredFormSeed[]>;
  /** The data types (at most 16) the organisation is given on deploy: a prescription, a pet, a car. Core creates a
   * type when its key is absent and never overwrites one the merchant has edited. */
  dataTypeSeeds?: DeclaredValue<DeclaredDataTypeSeed[]>;
  /** Theme source root. Nuxt 4 sets Vite's root to app/, so adapters pass rootDir explicitly. */
  themeDir?: string;
  /** Opt in to the Tailwind v4 virtual theme module; false keeps Tailwind entirely optional. */
  tailwind?: boolean;
  /** The theme's own tablet/normal layout breakpoints (min-width px).
   * Validated and defaulted (768/1024) into the manifest by Core's
   * resolveLayoutBreakpoints; an invalid pair here falls back with a console
   * warning rather than failing the build. */
  breakpoints?: LayoutBreakpoints;
  /**
   * Transforms `virtual:eldra/messages`'s content before it is served — called with the
   * manifest's own `messages` block (or the fallback catalogue, `{ defaultLocale: 'en-US',
   * locales: {} }`, when the theme ships no `i18n/` directory) and returning what the virtual
   * module actually exports. Absent, the module keeps serving that input unchanged.
   *
   * The one caller today is `@eldrajs/theme-nuxt`: it reads the public platform route once per
   * build (a read this package knows nothing about) and, once that read settles, sets this to a
   * closure merging the platform's response over whatever manifest messages it is handed
   * (`@eldrajs/theme-core/i18n`'s `mergeMessageCatalogues`/`resolveMessageCatalogue`) — set on the
   * same options object this function closed over, after `eldraTheme(options)` was already called,
   * which works because `load()` (like every other hook here) reads `options` through the closure,
   * not a snapshot taken at construction time, and Nuxt's own module `setup()` always finishes —
   * platform read included — before Vite's build hooks run.
   */
  resolveMessages?: (themeMessages: ThemeMessages) => ThemeMessages;
  /**
   * Transforms `virtual:eldra/tokens.css`'s content before it is served — called with the
   * manifest's own `tokens` and `looks` (the theme's, as authored) and returning the
   * `ThemeDesignTokens` the virtual module renders into generic `--eldra-color-*`/
   * `--eldra-container-*` CSS. Absent, the module keeps rendering
   * `normalizeThemeDesignTokens(manifest.tokens)` unchanged.
   *
   * The one caller today is `@eldrajs/theme-nuxt`: it reads the public platform route once per
   * build (a read this package knows nothing about) and, once that read settles, sets this to a
   * closure answering the platform's resolved catalog when the read succeeded, falling back to
   * `normalizeThemeDesignTokens(manifestTokens)` otherwise — set on the same options object this
   * function closed over, after `eldraTheme(options)` was already called, which works because
   * `load()` (like every other hook here) reads `options` through the closure, not a snapshot taken
   * at construction time, and Nuxt's own module `setup()` always finishes — platform read included
   * — before Vite's build hooks run.
   */
  resolveTokens?: (
    manifestTokens: ThemeDesignTokens | LegacyThemeTokens,
    manifestLooks: ManifestLooks | undefined
  ) => ThemeDesignTokens;
}
