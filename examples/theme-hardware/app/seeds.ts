import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type {
  DeclaredPageSeed,
  DeclaredTemplateSeed,
  DeclaredTemplateSeedBlock,
  ManifestTemplateRoles,
} from '@eldrajs/vite-plugin-theme';

/**
 * How a sample page (`pages/*.page.json`) becomes what Core seeds a site with. Every theme uses the
 * same rules; which pages and templates it seeds is its own, in `app/templates.ts`.
 *
 * A seed is the write Core makes on deploy, and the CMS only accepts `{ assetId: <uuid> }` for a media
 * field, so the sample pages' demo pictures (`{ assetId: "demo-hero", url, altText, … }`) are taken out
 * (`stripSeedMedia`). `navigation` and `footer` travel as the `header` and `footer` roles, which Core
 * makes the site's own components of, so every seeded page shares one of each.
 *
 * Read at config time only, never in the browser bundle, so `node:fs` is fine here.
 */
export interface SeedDeclaration {
  /** The route templates, in the order the manifest lists them. */
  templates: ReadonlyArray<{
    fixture: string;
    routePattern: string;
    schemaApiId: DeclaredTemplateSeed['schemaApiId'];
    title: string;
  }>;
  /** The pages, each with the block it exists for: Core creates that one locked. */
  pages: ReadonlyArray<{
    fixture: string;
    required?: string;
    audience?: DeclaredPageSeed['audience'];
  }>;
  /** Per block `apiId`, how a catalog template differs from its sample page. */
  catalogShape?: Readonly<Record<string, CatalogSeedShape>>;
  /** Per block `apiId`, the list items a catalog template drops, by one of their fields. */
  catalogDroppedItems?: Readonly<
    Record<string, { list: string; itemField: string; values: readonly string[] }>
  >;
  /** Blocks a template's sample page shows and its seed leaves out, by the block's `id`. */
  droppedBlocks?: ReadonlySet<string>;
  /** What a home seed's blocks say instead of the sample page's own words, by the block's `id`. */
  homeData?: Readonly<Record<string, Readonly<Record<string, unknown>>>>;
}

/** See `CATALOG_SEED_SHAPE` in the starter's `app/templates.ts`. */
export interface CatalogSeedShape {
  strip?: readonly string[];
  emptyLists?: readonly string[];
  templates?: Readonly<Record<string, string>>;
}

/** The block a role's data comes from, and the block a seed therefore drops. */
const ROLE_BLOCKS = { header: 'navigation', footer: 'footer' } as const;

/** The seeds one theme declares, read from its sample pages on every call (a dev server rescans). */
export function themeSeeds(declared: SeedDeclaration): {
  templates: () => DeclaredTemplateSeed[];
  pages: () => DeclaredPageSeed[];
  roles: () => ManifestTemplateRoles;
} {
  return {
    templates: () => templateSeeds(declared),
    pages: () => pageSeeds(declared),
    roles: templateRoles,
  };
}

/**
 * The seeded pages, in manifest declaration order.
 *
 * A page seed has no layout: its entry list **is** the page, in the fixture's
 * own block order, and Core lays it out in one column. So unlike a template
 * seed — which drops the two role blocks and lets the scanner's
 * `header`/`footer` switches frame the generated layout — this maps each of
 * them to a *region placement* where it stands: `navigation` becomes
 * `{ role: 'header' }` and `footer` becomes `{ role: 'footer' }`, keeping the
 * announcement bar above the header exactly as the fixture has it. Their block
 * data still travels once, as the roles, and Core resolves each
 * placement to the site's own reusable component, so every seeded page and
 * template shares one header and one footer.
 *
 * The slug and title come from the fixture itself rather than from a second
 * table, so `pages/cart.page.json` is the only place `/cart`'s own identity is
 * written down.
 */
function pageSeeds(declared: SeedDeclaration): DeclaredPageSeed[] {
  return declared.pages.map((seed) => {
    const fixture = pageFixture(seed.fixture);
    if (fixture.page === undefined) {
      throw new Error(
        `pages/${seed.fixture}.page.json seeds a page, so it must declare "page": { "slug": … }`
      );
    }
    if (
      seed.required !== undefined &&
      !fixture.blocks.some((block) => block.apiId === seed.required)
    ) {
      throw new Error(
        `pages/${seed.fixture}.page.json must carry a "${seed.required}" block — it is the block ` +
          'the page exists for, and the seed marks its node required'
      );
    }
    return {
      page: { slug: fixture.page.slug },
      title: fixture.title,
      ...(fixture.titles ? { titles: fixture.titles } : {}),
      ...(seed.audience ? { audience: seed.audience } : {}),
      blocks: fixture.blocks.map((block) => {
        const role = roleOf(block.apiId);
        if (role !== null) return { role };
        return {
          apiId: block.apiId,
          data: stripSeedMedia(block.data, blockFields(block.apiId), block.apiId),
          ...(block.apiId === seed.required ? { required: true as const } : {}),
        };
      }),
    };
  });
}

/** The seed templates, in manifest declaration order. */
function templateSeeds(declared: SeedDeclaration): DeclaredTemplateSeed[] {
  return declared.templates.map((seed) => ({
    routePattern: seed.routePattern,
    schemaApiId: seed.schemaApiId,
    title: seed.title,
    // `header`/`footer` are left at their default (true), so the generated
    // layout is one column: header role, the blocks below in fixture order,
    // footer role.
    blocks: pageFixture(seed.fixture)
      .blocks.filter((block) => !isRoleBlock(block.apiId) && !declared.droppedBlocks?.has(block.id))
      .map((block) => seedBlock(block, seed.schemaApiId !== 'home', declared)),
  }));
}

/**
 * One fixture block as a seed block: its data with everything that names the
 * fixture's own product or collection removed (catalog templates only — see
 * `catalogShape` and `catalogDroppedItems`), then the media strip
 * every seed goes through, plus the template bindings its layout node carries.
 */
function seedBlock(
  block: PageFixtureBlock,
  catalogRoute: boolean,
  declared: SeedDeclaration
): DeclaredTemplateSeedBlock {
  const data = { ...block.data, ...(catalogRoute ? {} : declared.homeData?.[block.id]) };
  const shape = catalogRoute ? declared.catalogShape?.[block.apiId] : undefined;
  for (const fieldId of shape?.strip ?? []) delete data[fieldId];
  for (const fieldId of shape?.emptyLists ?? []) {
    if (Array.isArray(data[fieldId])) data[fieldId] = [];
  }
  const dropped = catalogRoute ? declared.catalogDroppedItems?.[block.apiId] : undefined;
  if (dropped !== undefined && Array.isArray(data[dropped.list])) {
    data[dropped.list] = (data[dropped.list] as unknown[]).filter(
      (item) => !(isRecord(item) && dropped.values.includes(String(item[dropped.itemField])))
    );
  }
  return {
    id: block.id,
    apiId: block.apiId,
    data: stripSeedMedia(data, blockFields(block.apiId), block.apiId),
    ...(shape?.templates === undefined ? {} : { templates: { ...shape.templates } }),
  };
}

/** The `header`/`footer` block data every seed's layout places. */
function templateRoles(): ManifestTemplateRoles {
  const home = pageFixture('home');
  const role = (apiId: string): { apiId: string; data: Record<string, unknown> } => {
    const block = home.blocks.find((candidate) => candidate.apiId === apiId);
    if (block === undefined) {
      throw new Error(`pages/home.page.json declares no "${apiId}" block to seed the role from`);
    }
    return { apiId, data: stripSeedMedia(block.data, blockFields(apiId), apiId) };
  };
  return { header: role(ROLE_BLOCKS.header), footer: role(ROLE_BLOCKS.footer) };
}

/**
 * A copy of `data` with every media value the CMS would refuse removed, walked
 * against the block's own field types so a media field nested in a `composite`
 * or a `list` (`navigation`'s `links[].features[].image`, `hero`'s
 * `slides[].image`) is reached too — the same walk
 * `@eldrajs/vite-plugin-theme`'s `checkSeedMedia` reports on, which is what
 * `eldra-theme validate` applies to `mock.json`.
 *
 * A write-valid value (`{ assetId: <uuid>, framing? }`) is kept: a theme that
 * seeds a real asset id keeps it. Everything else is dropped rather than
 * blanked, because absent is what the CMS accepts for a media field and what
 * every `mock.json` already does. The input is never mutated.
 *
 * **A seed block is created *published*, so it must satisfy publish validation
 * too, not just the write-side media rule** — and a published entry cannot omit
 * a value for a `required` field. So a required media field that has no
 * write-valid value left after the strip is not something this can shrug at:
 *
 * - Inside a **list item**, the item is dropped. The list is the only unit that
 *   can be removed without inventing data, and a shorter list is a shape the
 *   block already renders (`hero`'s four demo `slides[]` all require an image,
 *   so the seeded hero gets `slides: []` — which is what its `mock.json`
 *   carries too).
 * - Anywhere else — at the top level of the block, or inside a non-list
 *   `composite` — there is nothing to drop, so the **block is unseedable** and
 *   this throws, naming the block and the field. The seeds therefore
 *   cannot emit a seed Core would refuse to publish; it fails the build
 *   instead. No block in this starter has such a field today, which is exactly
 *   why the guard has to be here rather than in a reviewer's head.
 */
export function stripSeedMedia(
  data: Record<string, unknown>,
  fields: readonly ManifestField[],
  apiId: string
): Record<string, unknown> {
  const copy = structuredClone(data);
  const missing = stripInto(copy, fields);
  if (missing !== null) {
    throw new Error(
      `${apiId}: cannot be seeded — the required media field "${missing}" has no write-valid ` +
        `value, and a seed block is created published. Give it a real {assetId: <uuid>}, move ` +
        `the field into a list item, or drop its "required" validator.`
    );
  }
  return copy;
}

/** One field of a block's `block.json`, as the manifest carries it verbatim. */
export interface ManifestField {
  fieldId: string;
  type: string;
  validators?: { required?: boolean; [key: string]: unknown };
  metadata?: {
    multiple?: boolean;
    fields?: ManifestField[];
    item?: ManifestField;
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

interface PageFixtureBlock {
  id: string;
  apiId: string;
  data: Record<string, unknown>;
}

interface PageFixture {
  /** The sample page's own template name — documentation, for a fixture that
   * backs a route template or no seed at all. */
  template?: string;
  /** Set instead of `template` by a fixture that seeds a static **page**: the
   * slug it is created at (`cart` → `/cart`). */
  page?: { slug: string };
  title: string;
  /** The title per language, for the page a site starts with; needs a platform on contract 6.65.0. */
  titles?: Record<string, string>;
  blocks: PageFixtureBlock[];
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MEDIA_VALUE_KEYS = new Set(['assetId', 'framing']);

function isRoleBlock(apiId: string): boolean {
  return roleOf(apiId) !== null;
}

/** Which page region a fixture block *is*, or null for an ordinary block. */
function roleOf(apiId: string): 'header' | 'footer' | null {
  if (apiId === ROLE_BLOCKS.header) return 'header';
  if (apiId === ROLE_BLOCKS.footer) return 'footer';
  return null;
}

/**
 * Strips `data` in place and returns the path of the first **required** media
 * field left without a write-valid value, or `null`. A list item that reports
 * one is dropped here — that is the only place a missing required value can be
 * resolved without inventing data — so a non-null return always means the
 * caller has nothing left to drop.
 */
function stripInto(
  data: Record<string, unknown>,
  fields: readonly ManifestField[],
  prefix = ''
): string | null {
  for (const field of fields) {
    const fieldId = field.fieldId;
    if (typeof fieldId !== 'string' || fieldId === '') continue;
    const path = prefix === '' ? fieldId : `${prefix}.${fieldId}`;
    const metadata = isRecord(field.metadata) ? field.metadata : {};

    if (field.type === 'media') {
      // Checked even when the key is absent: a required media field the
      // fixture never set is just as unpublishable as one this strips.
      if (Object.hasOwn(data, fieldId)) {
        const value = data[fieldId];
        if (metadata.multiple === true && Array.isArray(value))
          keepValidMedia(data, fieldId, value);
        else if (!isWriteValidMedia(value)) delete data[fieldId];
      }
      if (isRequired(field) && !Object.hasOwn(data, fieldId)) return path;
      continue;
    }

    if (!Object.hasOwn(data, fieldId)) continue;
    const value = data[fieldId];

    if (field.type === 'composite') {
      // No unit to drop here — a composite is one value, so a missing required
      // media inside it travels up to the nearest list item, or out of the block.
      if (isRecord(value)) {
        const missing = stripInto(value, fieldList(metadata.fields), path);
        if (missing !== null) return missing;
      }
      continue;
    }

    if (field.type === 'list') {
      const item = isRecord(metadata.item) ? (metadata.item as ManifestField) : null;
      if (item === null || !Array.isArray(value)) continue;
      if (item.type === 'media') {
        // A required media *item* means every member must be valid, and an
        // invalid one is simply not kept — `keepValidMedia` already does that.
        keepValidMedia(data, fieldId, value);
        continue;
      }
      const itemFields =
        item.type === 'composite'
          ? fieldList(isRecord(item.metadata) ? item.metadata.fields : undefined)
          : [];
      if (itemFields.length === 0) continue;
      const kept: unknown[] = [];
      for (const entry of value) {
        if (!isRecord(entry)) {
          kept.push(entry);
          continue;
        }
        // A list item whose required media cannot survive the strip is dropped
        // whole: the item is the smallest thing that can go, and a shorter list
        // is a shape the block already renders.
        if (stripInto(entry, itemFields, `${path}[]`) === null) kept.push(entry);
      }
      data[fieldId] = kept;
    }
  }
  return null;
}

/** Keep only the write-valid members of a multi-value media field; a field
 * left with nothing is dropped rather than seeded as an empty list, so it
 * reads exactly like a media field a `mock.json` omits. */
function keepValidMedia(data: Record<string, unknown>, fieldId: string, value: unknown[]): void {
  const kept = value.filter(isWriteValidMedia);
  if (kept.length === 0) delete data[fieldId];
  else data[fieldId] = kept;
}

function isRequired(field: ManifestField): boolean {
  const validators = field.validators;
  return isRecord(validators) && validators.required === true;
}

/** The one media shape the CMS accepts on write — the rule
 * `@eldrajs/vite-plugin-theme` enforces for `mock.json` and for seeds. */
function isWriteValidMedia(value: unknown): boolean {
  if (!isRecord(value)) return false;
  return (
    Object.keys(value).every((key) => MEDIA_VALUE_KEYS.has(key)) &&
    typeof value.assetId === 'string' &&
    UUID_PATTERN.test(value.assetId)
  );
}

function fieldList(value: unknown): ManifestField[] {
  return Array.isArray(value) ? (value as ManifestField[]) : [];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// Read from disk on every call, never cached: `nuxt.config.ts` and `.storybook/main.ts` pass the
// seeds as functions the theme plugin calls on each scan, and a long-running dev server's rescan
// must see a fixture as it is now, not as it was when the config loaded.

function pageFixture(name: string): PageFixture {
  return readJson<PageFixture>(`../pages/${name}.page.json`);
}

/** A block's declared fields, read straight from its `block.json` — the
 * scanner copies them into the manifest verbatim, so these *are* the manifest
 * field types the media walk needs. */
function blockFields(apiId: string): ManifestField[] {
  return fieldList(readJson<{ fields?: unknown }>(`../blocks/${apiId}/block.json`).fields);
}

function readJson<T>(relative: string): T {
  return JSON.parse(readFileSync(fileURLToPath(new URL(relative, import.meta.url)), 'utf8')) as T;
}
