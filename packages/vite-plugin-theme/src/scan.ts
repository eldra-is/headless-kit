import Ajv, { type ErrorObject } from 'ajv';
import {
  RESERVED_THEME_IDS,
  RICH_TEXT_TOOLBAR_CONTROLS,
  THEME_ID_PATTERN,
} from '@eldrajs/theme-core';
import {
  DesignTokenValidationError,
  normalizeThemeDesignTokens,
} from '@eldrajs/theme-core/design-tokens';
import { resolveLayoutBreakpoints } from '@eldrajs/theme-core/layout';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative } from 'node:path';
import { blockJsonSchema } from './blockSchema';
import { migrationChecks, validMigrationFieldShape } from './migrations';
import { checkSeedData } from './seedData';
import { validateDataTypeSeeds } from './dataTypeSeeds';
import { validateFormSeeds } from './formSeeds';
import { validateLooks } from './looks';
import { validatePageSeeds, validateTemplateRoles, validateTemplateSeeds } from './templates';
import { codePointLength, isRecord, resolveDeclared, stripPlainTextControls } from './util';
import type {
  BlockDefinition,
  EldraThemeOptions,
  LinkKind,
  ManifestLooks,
  ManifestRoute,
  ScanOptions,
  ScanResult,
  ThemeManifest,
  ThemeManifestCapabilities,
  ThemeMessages,
} from './types';

const MAX_BLOCKS = 100;
const MAX_MOCK_BYTES = 64 * 1024;
const MAX_MANIFEST_BYTES = 2 * 1024 * 1024;
const MAX_COMPOSITE_DEPTH = 5;
const MAX_CUSTOM_PAGES = 100;
const MAX_CUSTOM_PAGE_PATH_BYTES = 255;
const MAX_CUSTOM_PAGE_TITLE_LENGTH = 80;
const MAX_CUSTOM_PAGE_DESCRIPTION_LENGTH = 240;
const DEFAULT_ROUTES: ManifestRoute[] = [{ pattern: '/:path(.*)*', kind: 'page' }];
const SEMVER_PATTERN =
  /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/;
const SLOT_ID_PATTERN = /^[a-z][a-z0-9-]{0,47}$/;
// Mirrors Core's stripControlRunes: Unicode categories Cc (IsControl) and Cf (format).
const SLOT_CONTROL_CHARS = /[\p{Cc}\p{Cf}]/gu;
const RICH_TEXT_TOOLBAR_CONTROL_SET = new Set<string>(RICH_TEXT_TOOLBAR_CONTROLS);
/** What a `link` value may be — six destinations plus `none`, the heading that
 * groups the links under it and goes nowhere itself. Core validates a stored
 * value against the same set. */
const LINK_KINDS: readonly LinkKind[] = [
  'product',
  'collection',
  'category',
  'entry',
  'page',
  'url',
  'none',
];
const LINK_KIND_SET = new Set<string>(LINK_KINDS);
/** The three metadata keys Core's `link` field type declares, and therefore
 * the whole surface a block.json may carry on one. */
const LINK_METADATA_KEYS = ['kinds', 'allowedEntrySchemaApiIds', 'tree'] as const;
const SCHEMA_API_ID_PATTERN = /^[a-z][a-z0-9-]{1,48}$/;

/** A message key: a dotted path of camelCase segments (`header.menu`,
 * `cart.empty.title`). Mirrors Core's own grammar for a theme message key. */
const MESSAGE_KEY_PATTERN = /^[a-z0-9]+([A-Z][a-z0-9]*)*(\.[a-z0-9]+([A-Z][a-z0-9]*)*)*$/;
const MAX_MESSAGE_KEY_LENGTH = 128;
const MAX_MESSAGE_VALUE_LENGTH = 2000;
const MAX_MESSAGE_KEYS = 2000;
const MAX_MESSAGE_LOCALES = 20;
/** The canonical `ll-RR` spelling the kit uses elsewhere (`en-US`, `is-IS`):
 * two lowercase language letters, a hyphen, two uppercase region letters. */
const LOCALE_TAG_PATTERN = /^[a-z]{2}-[A-Z]{2}$/;

const ajv = new Ajv({ allErrors: true, allowUnionTypes: true });
const validateBlockJson = ajv.compile(blockJsonSchema);

/** Every capability this version knows, at the version it knows. */
const THEME_MANIFEST_CAPABILITIES: Readonly<Record<keyof ThemeManifestCapabilities, 1>> = {
  draftPreview: 1,
  liveValues: 1,
};

/**
 * The runtime's declared capabilities, as the manifest carries them: absent when there are none,
 * and only the ones this version knows, at the version it knows. Anything else is an error rather
 * than something Studio would be told the theme can do.
 */
function validateCapabilities(
  capabilities: ScanOptions['capabilities'],
  errors: string[]
): { capabilities?: ThemeManifestCapabilities } {
  if (capabilities === undefined) return {};
  const declared: ThemeManifestCapabilities = {};
  for (const [name, version] of Object.entries(capabilities as Record<string, unknown>)) {
    if (version === undefined) continue;
    if (!Object.hasOwn(THEME_MANIFEST_CAPABILITIES, name)) {
      errors.push(`capabilities: unknown capability "${name}"`);
    } else if (version !== THEME_MANIFEST_CAPABILITIES[name as keyof ThemeManifestCapabilities]) {
      errors.push(`capabilities.${name}: unsupported version ${JSON.stringify(version)}`);
    } else {
      declared[name as keyof ThemeManifestCapabilities] = 1;
    }
  }
  return Object.keys(declared).length === 0 ? {} : { capabilities: declared };
}

export function scanTheme(opts: ScanOptions): ScanResult {
  const themeDir = opts.themeDir;
  const blocksDir = join(themeDir, 'blocks');
  const errors: string[] = [];
  const previous = previousBlocks(opts.previousManifest, errors);
  const blockDirs: Record<string, string> = {};
  const blocks: ThemeManifest['blocks'] = [];
  const seenApiIds = new Set<string>();
  const blockFiles = new Map<string, string>();

  const packageJson = readJsonObject(join(themeDir, 'package.json'), themeDir, errors);
  const entries = directoryNames(blocksDir, errors);
  if (entries.length > MAX_BLOCKS) {
    errors.push(`blocks: contains ${entries.length} blocks — exceeds ${MAX_BLOCKS}`);
  }

  for (const dirName of entries.slice(0, MAX_BLOCKS)) {
    const blockDir = join(blocksDir, dirName);
    const blockFile = join(blockDir, 'block.json');
    const relativeBlockFile = toRelative(themeDir, blockFile);
    const block = readJsonObject(blockFile, themeDir, errors);
    if (block === null) continue;

    const validBlock = validateBlockJson(block);
    if (!validBlock) {
      for (const error of validateBlockJson.errors ?? []) {
        errors.push(formatAjvError(relativeBlockFile, error));
      }
    }
    semanticChecks(relativeBlockFile, block, errors);
    if (validBlock)
      migrationChecks(
        relativeBlockFile,
        block as unknown as BlockDefinition,
        previous.get(String(block.apiId)),
        errors
      );

    const apiId = typeof block.apiId === 'string' ? block.apiId : dirName;
    if (apiId !== dirName) {
      errors.push(
        `${relativeBlockFile}: apiId — must match directory name "${dirName}" (got "${apiId}")`
      );
    }
    if (seenApiIds.has(apiId)) {
      errors.push(`${relativeBlockFile}: apiId — duplicate apiId "${apiId}"`);
    }
    seenApiIds.add(apiId);
    blockDirs[apiId] = blockDir;

    const componentFile = join(blockDir, 'Block.vue');
    if (!existsSync(componentFile))
      errors.push(`${toRelative(themeDir, componentFile)}: file is required`);

    const mockFile = join(blockDir, 'mock.json');
    let mock: Record<string, unknown> | null = null;
    if (existsSync(mockFile)) {
      const size = statSync(mockFile).size;
      if (size > MAX_MOCK_BYTES) {
        errors.push(`${toRelative(themeDir, mockFile)}: exceeds 64 KB (${size} bytes)`);
      } else {
        mock = readJsonObject(mockFile, themeDir, errors);
      }
    } else {
      errors.push(`${toRelative(themeDir, mockFile)}: file is required`);
    }
    if (mock !== null && validBlock) {
      const mockPath = toRelative(themeDir, mockFile);
      checkSeedData(
        (path, message) => `${mockPath}: ${path}: ${message}`,
        Array.isArray(block.fields) ? (block.fields as Array<Record<string, unknown>>) : [],
        mock,
        errors
      );
    }

    let previewImage: string | null = null;
    const previewFile = join(blockDir, 'preview.png');
    if (existsSync(previewFile)) {
      previewImage = `.eldra/previews/${apiId}.png`;
      const target = join(themeDir, previewImage);
      mkdirSync(dirname(target), { recursive: true });
      copyFileSync(previewFile, target);
    }

    blocks.push({
      ...block,
      category: typeof block.category === 'string' ? block.category : 'general',
      mock: mock ?? {},
      previewImage,
    });
    blockFiles.set(apiId, relativeBlockFile);
  }

  // Slot allowlist membership is checked against the full same-manifest apiId
  // set once every block has been read (§14 binding rule 1).
  const knownApiIds = new Set(blocks.map((block) => block.apiId));
  for (const block of blocks) {
    const slots = Array.isArray(block.slots) ? (block.slots as Array<Record<string, unknown>>) : [];
    for (const slot of slots) {
      if (!Array.isArray(slot.allowedBlockApiIds)) continue;
      for (const id of slot.allowedBlockApiIds) {
        if (typeof id !== 'string' || !knownApiIds.has(id)) {
          const file = typeof block.apiId === 'string' ? (blockFiles.get(block.apiId) ?? '') : '';
          errors.push(`${file}: slots — unknown allowlisted block "${String(id)}"`);
        }
      }
    }
  }

  const templates = validateTemplateSeeds(opts.templates ?? [], blocks, errors);
  // Cross-checked against the seeds just validated: a role a seed's layout
  // places — generated or declared — and the theme did not declare the block
  // data for is an error naming that seed.
  const templateRoles = validateTemplateRoles(opts.templateRoles, blocks, templates, errors);
  // The static page seeds in the same declared list. They are validated after
  // the roles, because a page seed may *place* the header/footer region and
  // that placement only resolves to something if the theme declared the role.
  const pageSeeds = validatePageSeeds(
    opts.templates ?? [],
    blocks,
    templates,
    templateRoles,
    errors
  );
  const formSeeds = validateFormSeeds(opts.formSeeds, errors);
  const dataTypeSeeds = validateDataTypeSeeds(opts.dataTypeSeeds, errors);
  // The theme's own i18n message catalogue, read beside tokens.json/blocks —
  // see readMessages. Absent (not computed to {}) when the theme ships no
  // i18n/ directory.
  const messages = readMessages(themeDir, packageJson, errors);

  const themeId = readThemeId(packageJson, errors);
  const tokens = readTokens(themeDir, errors);
  const looks = readLooks(themeDir, tokens, errors);

  const manifest: ThemeManifest = {
    manifestVersion: 2,
    theme: {
      id: themeId,
      // The theme's optional default message locale is declared beside name
      // and version, under package.json's own `eldra` key — see readMessages.
      name: sanitizeThemeName(typeof packageJson?.name === 'string' ? packageJson.name : ''),
      version: typeof packageJson?.version === 'string' ? packageJson.version : '0.0.0',
      framework: opts.framework ?? 'vite',
      sdk: {
        core: resolvePackageVersion(themeDir, '@eldrajs/theme-core'),
        vitePlugin: resolvePackageVersion(themeDir, '@eldrajs/vite-plugin-theme'),
      },
    },
    blocks,
    routes: opts.routes ?? DEFAULT_ROUTES,
    customPages: validateCustomPages(opts.customPages ?? [], errors),
    // Seeds are validated against the blocks just scanned — every referenced
    // apiId must be one the theme ships, and the data must be a write Core
    // accepts. Omitted from the manifest entirely when the theme declares
    // none, so a theme that seeds nothing keeps emitting the file shape it
    // always has.
    ...(templates.length === 0 ? {} : { templates }),
    // Same reasoning as `templates`: absent rather than empty when the theme
    // declares no roles, so a theme that seeds no header/footer keeps
    // emitting the manifest shape an older Core already accepts.
    ...(templateRoles === undefined ? {} : { templateRoles }),
    // Absent rather than empty for the same reason. The home page is not here:
    // it stays the `templates` entry it has always been, which Core maps to the
    // site's root Page itself.
    ...(pageSeeds.length === 0 ? {} : { pageSeeds }),
    // Absent rather than empty for the same reason.
    ...(formSeeds.length === 0 ? {} : { formSeeds }),
    // Absent rather than empty for the same reason.
    ...(dataTypeSeeds.length === 0 ? {} : { dataTypeSeeds }),
    tokens,
    ...(looks === undefined ? {} : { looks }),
    // Absent rather than empty when the theme ships no i18n/ directory, so a
    // theme that declares no texts keeps emitting the manifest shape an
    // older Core already accepts (and today's manifests stay byte-identical).
    ...(messages === undefined ? {} : { messages }),
    ...validateCapabilities(opts.capabilities, errors),
  };
  // Resolved independently of the manifest object above: it must never be
  // serialized into `.eldra/manifest.json` (Core's ingest rejects an
  // unrecognized top-level key), so it travels through `ScanResult` instead —
  // see plugin.ts's separate `virtual:eldra/breakpoints` module.
  const breakpoints = resolveLayoutBreakpoints(opts.breakpoints);

  if (!/^[a-z][a-z0-9-]{1,48}$/.test(manifest.theme.name)) {
    errors.push('package.json: name — cannot be sanitized to a valid theme name');
  }
  if (!SEMVER_PATTERN.test(manifest.theme.version)) {
    errors.push(`package.json: version — must be semver (got "${manifest.theme.version}")`);
  }
  validateRoutes(manifest.routes, errors);
  if (
    new TextEncoder().encode(`${JSON.stringify(manifest, null, 2)}\n`).byteLength >
    MAX_MANIFEST_BYTES
  ) {
    errors.push('.eldra/manifest.json: exceeds 2 MB');
  }

  return errors.length === 0
    ? { manifest, blockDirs, errors, breakpoints }
    : { manifest: null, blockDirs, errors, breakpoints };
}

function validateCustomPages(
  pages: NonNullable<ScanOptions['customPages']>,
  errors: string[]
): ThemeManifest['customPages'] {
  if (pages.length > MAX_CUSTOM_PAGES) {
    errors.push(`customPages: contains ${pages.length} pages — exceeds ${MAX_CUSTOM_PAGES}`);
  }
  const normalized: ThemeManifest['customPages'] = [];
  const seen = new Set<string>();
  for (const [index, page] of pages.slice(0, MAX_CUSTOM_PAGES).entries()) {
    if (!validCustomPagePath(page.path)) {
      errors.push(`customPages[${index}].path — invalid static path`);
    } else if (seen.has(page.path)) {
      errors.push(`customPages[${index}].path — duplicate path ${JSON.stringify(page.path)}`);
    }
    seen.add(page.path);
    const title = stripPlainTextControls(page.title).trim();
    if (codePointLength(title) < 1 || codePointLength(title) > MAX_CUSTOM_PAGE_TITLE_LENGTH) {
      errors.push(
        `customPages[${index}].title — must contain 1..${MAX_CUSTOM_PAGE_TITLE_LENGTH} characters`
      );
    }
    const description =
      page.description === undefined ? undefined : stripPlainTextControls(page.description).trim();
    if (
      description !== undefined &&
      codePointLength(description) > MAX_CUSTOM_PAGE_DESCRIPTION_LENGTH
    ) {
      errors.push(
        `customPages[${index}].description — exceeds ${MAX_CUSTOM_PAGE_DESCRIPTION_LENGTH} characters`
      );
    }
    normalized.push({
      path: page.path,
      title,
      ...(description === undefined ? {} : { description }),
    });
  }
  return normalized;
}

function validCustomPagePath(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value !== '' &&
    new TextEncoder().encode(value).byteLength <= MAX_CUSTOM_PAGE_PATH_BYTES &&
    value.startsWith('/') &&
    !value.includes('//') &&
    !/[:?#*\\]/.test(value) &&
    (value === '/' || !value.endsWith('/'))
  );
}

function directoryNames(blocksDir: string, errors: string[]): string[] {
  if (!existsSync(blocksDir)) {
    errors.push('blocks: directory is required');
    return [];
  }
  return readdirSync(blocksDir)
    .filter((name) => statSync(join(blocksDir, name)).isDirectory())
    .sort((a, b) => a.localeCompare(b));
}

function readJsonObject(
  path: string,
  themeDir: string,
  errors: string[]
): Record<string, unknown> | null {
  const file = toRelative(themeDir, path);
  if (!existsSync(path)) {
    errors.push(`${file}: file is required`);
    return null;
  }
  try {
    const source = readFileSync(path, 'utf8');
    const duplicate = duplicateJsonKey(source);
    if (duplicate !== null) {
      errors.push(`${file}: invalid JSON — duplicate object key ${JSON.stringify(duplicate)}`);
      return null;
    }
    const parsed: unknown = JSON.parse(source);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      errors.push(`${file}: root — must be an object`);
      return null;
    }
    return parsed as Record<string, unknown>;
  } catch (error) {
    errors.push(
      `${file}: invalid JSON — ${error instanceof Error ? error.message : String(error)}`
    );
    return null;
  }
}

function duplicateJsonKey(source: string): string | null {
  let offset = 0;
  let duplicate: string | null = null;
  const whitespace = () => {
    while (/\s/.test(source[offset] ?? '')) offset += 1;
  };
  const string = (): string => {
    const start = offset;
    offset += 1;
    while (offset < source.length) {
      if (source[offset] === '\\') {
        offset += 2;
        continue;
      }
      if (source[offset] === '"') {
        offset += 1;
        return JSON.parse(source.slice(start, offset)) as string;
      }
      offset += 1;
    }
    throw new Error('unterminated string');
  };
  const value = (): void => {
    whitespace();
    if (source[offset] === '{') {
      objectValue();
      return;
    }
    if (source[offset] === '[') {
      offset += 1;
      whitespace();
      if (source[offset] === ']') {
        offset += 1;
        return;
      }
      for (;;) {
        value();
        whitespace();
        if (source[offset] === ']') {
          offset += 1;
          return;
        }
        if (source[offset] !== ',') throw new Error('invalid array');
        offset += 1;
      }
    }
    if (source[offset] === '"') {
      string();
      return;
    }
    const match = /^(?:-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null)/.exec(
      source.slice(offset)
    );
    if (!match) throw new Error('invalid value');
    offset += match[0].length;
  };
  const objectValue = (): void => {
    offset += 1;
    whitespace();
    const keys = new Set<string>();
    if (source[offset] === '}') {
      offset += 1;
      return;
    }
    for (;;) {
      whitespace();
      if (source[offset] !== '"') throw new Error('invalid object key');
      const key = string();
      if (keys.has(key) && duplicate === null) duplicate = key;
      keys.add(key);
      whitespace();
      if (source[offset] !== ':') throw new Error('missing colon');
      offset += 1;
      value();
      whitespace();
      if (source[offset] === '}') {
        offset += 1;
        return;
      }
      if (source[offset] !== ',') throw new Error('invalid object');
      offset += 1;
    }
  };
  try {
    value();
  } catch {
    return null;
  }
  return duplicate;
}

function formatAjvError(file: string, error: ErrorObject): string {
  const params = error.params as {
    missingProperty?: string;
    pattern?: string;
    additionalProperty?: string;
  };
  const where =
    error.instancePath === ''
      ? (params.missingProperty ?? '(root)')
      : error.instancePath
          .slice(1)
          .replaceAll('/', '.')
          .replace(/\.(\d+)/g, '[$1]');
  if (error.keyword === 'pattern') {
    const data = typeof error.data === 'string' ? ` (got ${JSON.stringify(error.data)})` : '';
    return `${file}: ${where} — must match ${params.pattern ?? ''}${data}`;
  }
  if (error.keyword === 'additionalProperties') {
    const property = params.additionalProperty ?? '';
    // Schema ids are not portable across organizations, so a theme may never
    // name one; catalog products and collections are (`allowProducts` /
    // `allowCollections` are part of the relation schema).
    if (property === 'allowedSchemaIds') {
      return `${file}: ${where}.${property} — themes may use only relation.allowedTagIds, relation.allowProducts and relation.allowCollections`;
    }
    return `${file}: ${where} — unknown property "${property}"`;
  }
  return `${file}: ${where} — ${error.message ?? 'invalid'}`;
}

function semanticChecks(file: string, block: Record<string, unknown>, errors: string[]): void {
  const fields = Array.isArray(block.fields)
    ? (block.fields as Array<Record<string, unknown>>)
    : [];
  priceFieldChecks(file, fields, 'fields', errors);
  const seen = new Set<string>();
  let titleCount = 0;
  const groups = Array.isArray(block.groups)
    ? (block.groups as Array<Record<string, unknown>>)
    : [];
  const groupIds = new Set<string>();
  groups.forEach((group, index) => {
    const groupId = String(group.groupId ?? '');
    if (groupIds.has(groupId))
      errors.push(`${file}: groups[${index}] — duplicate groupId "${groupId}"`);
    groupIds.add(groupId);
  });
  fields.forEach((field, index) => {
    const id = String(field.fieldId ?? '');
    if (seen.has(id)) errors.push(`${file}: fields[${index}] — duplicate fieldId "${id}"`);
    seen.add(id);
    if (field.isTitle === true) titleCount += 1;
    if (field.relation !== undefined && field.type !== 'reference') {
      errors.push(
        `${file}: fields[${index}].relation — only allowed on type "reference" (got "${String(field.type)}")`
      );
    }
    // A relation with no target would let Studio offer nothing to pick and
    // leave Core with no rule to validate against on publish — a relation
    // carrying only `multiple` included. Core's manifest ingest refuses the
    // same shape with the same wording.
    if (isRecord(field.relation) && !namesARelationTarget(field.relation)) {
      errors.push(
        `${file}: fields[${index}] — relation requires one of allowedTagIds, allowProducts or allowCollections`
      );
    }
    if (field.groupId !== undefined && !groupIds.has(String(field.groupId))) {
      errors.push(
        `${file}: fields[${index}].groupId — references undeclared group "${String(field.groupId)}"`
      );
    }
    const depth = compositeDepth(field);
    if (depth > MAX_COMPOSITE_DEPTH) {
      errors.push(
        `${file}: fields[${index}].metadata — composite nesting depth ${depth} exceeds ${MAX_COMPOSITE_DEPTH}`
      );
    }
    const metadata =
      field.metadata !== null && typeof field.metadata === 'object'
        ? (field.metadata as Record<string, unknown>)
        : {};
    if ('framing' in metadata || 'framingAspectRatio' in metadata) {
      if (field.type !== 'media') {
        const key = 'framing' in metadata ? 'framing' : 'framingAspectRatio';
        errors.push(`${file}: fields[${index}].metadata.${key} — only allowed on type "media"`);
      } else {
        if ('framing' in metadata && typeof metadata.framing !== 'boolean') {
          errors.push(`${file}: fields[${index}].metadata.framing — must be a boolean`);
        }
        if ('framingAspectRatio' in metadata) {
          const ratio = metadata.framingAspectRatio;
          if (typeof ratio !== 'string' || !/^[1-9][0-9]*\/[1-9][0-9]*$/.test(ratio)) {
            errors.push(
              `${file}: fields[${index}].metadata.framingAspectRatio — must be "W/H" with positive integers (got "${String(ratio)}")`
            );
          } else if (metadata.framing !== true) {
            errors.push(
              `${file}: fields[${index}].metadata.framingAspectRatio — requires metadata.framing: true`
            );
          }
        }
      }
    }
    if ('toolbar' in metadata) {
      if (field.type !== 'rich-text') {
        errors.push(
          `${file}: fields[${index}].metadata.toolbar — only allowed on type "rich-text"`
        );
      } else {
        const toolbar = metadata.toolbar;
        if (!Array.isArray(toolbar) || toolbar.some((control) => typeof control !== 'string')) {
          errors.push(
            `${file}: fields[${index}].metadata.toolbar — must be an array of control ids`
          );
        } else {
          const controlSeen = new Set<string>();
          for (const control of toolbar as string[]) {
            if (!RICH_TEXT_TOOLBAR_CONTROL_SET.has(control)) {
              errors.push(
                `${file}: fields[${index}].metadata.toolbar — unknown control "${control}"`
              );
            } else if (controlSeen.has(control)) {
              errors.push(
                `${file}: fields[${index}].metadata.toolbar — duplicate control "${control}"`
              );
            } else {
              controlSeen.add(control);
            }
          }
        }
      }
    }
  });
  if (titleCount > 1)
    errors.push(`${file}: fields — at most one field may set isTitle (found ${titleCount})`);

  // Conditional visibility is checked per *field set* — top level, each
  // composite's children, each list item's children — because that is the
  // scope a sibling reference resolves in.
  checkFieldSetVisibility(file, fields, 'fields', errors);

  // `link` metadata is checked over the same nesting, because a link is most
  // often a list's item rather than a top-level field, and a `cards`
  // declaration is legal only on a top-level link or a top-level list's item.
  checkLinkFieldSet(file, fields, 'fields', 'top', errors);

  const slots = Array.isArray(block.slots) ? (block.slots as Array<Record<string, unknown>>) : [];
  const slotIds = new Set<string>();
  for (const [index, slot] of slots.entries()) {
    const slotId = typeof slot.id === 'string' ? slot.id : '';
    if (!SLOT_ID_PATTERN.test(slotId)) {
      errors.push(
        `${file}: slots[${index}] — invalid slot id "${String(slot.id)}" (expected ^[a-z][a-z0-9-]{0,47}$)`
      );
    } else if (slotIds.has(slotId)) {
      errors.push(`${file}: slots[${index}] — duplicate slot id "${slotId}"`);
    } else {
      slotIds.add(slotId);
    }
    // strip control characters from label/description (mirror Core)
    if (typeof slot.label === 'string') slot.label = slot.label.replace(SLOT_CONTROL_CHARS, '');
    if (typeof slot.description === 'string')
      slot.description = slot.description.replace(SLOT_CONTROL_CHARS, '');
    if (Array.isArray(slot.allowedBlockApiIds) && slot.allowedBlockApiIds.includes(block.apiId)) {
      errors.push(
        `${file}: slots[${index}] — allowedBlockApiIds may not contain the host block "${String(block.apiId)}"`
      );
    }
  }
}

/** Where a link field sits, which is what decides whether it may declare
 *  `tree.cards`: a public read projects a top-level link field and the link
 *  item of a top-level list (a header menu), and nothing deeper. */
type LinkPlacement = 'top' | 'topListItem' | 'nested';

/**
 * The `link` half of the field grammar, over one field set and everything
 * nested under it.
 *
 * Three metadata keys belong to `link` and to nothing else, so a block that
 * puts `kinds` on a string field learns that here rather than from Core's
 * ingest. `tree` is declared on the link itself (a `list` can carry only
 * `allowedSchemas` and `item`), as `true` or as a declaration object; see
 * `checkLinkTree`.
 */
function checkLinkFieldSet(
  file: string,
  fields: Array<Record<string, unknown>>,
  path: string,
  placement: LinkPlacement,
  errors: string[],
  depth = 1,
  isListItem = false
): void {
  if (depth > MAX_COMPOSITE_DEPTH + 1) return;
  fields.forEach((field, index) => {
    if (!isRecord(field)) return;
    const at = isListItem ? path : `${path}[${index}]`;
    checkLinkField(file, field, at, placement, errors);
    const metadata = isRecord(field.metadata) ? field.metadata : null;
    if (metadata === null) return;
    if (Array.isArray(metadata.fields)) {
      checkLinkFieldSet(
        file,
        metadata.fields.filter(isRecord),
        `${at}.metadata.fields`,
        'nested',
        errors,
        depth + 1
      );
    }
    if (isRecord(metadata.item)) {
      // Only a top-level list's own item is a header menu; the item of a list
      // inside a composite or another list is nested.
      checkLinkFieldSet(
        file,
        [metadata.item],
        `${at}.metadata.item`,
        placement === 'top' ? 'topListItem' : 'nested',
        errors,
        depth + 1,
        true
      );
    }
  });
}

function checkLinkField(
  file: string,
  field: Record<string, unknown>,
  at: string,
  placement: LinkPlacement,
  errors: string[]
): void {
  const metadata = isRecord(field.metadata) ? field.metadata : {};
  const declared = LINK_METADATA_KEYS.filter((key) => key in metadata);
  if (declared.length === 0) return;
  if (field.type !== 'link') {
    for (const key of declared) {
      errors.push(`${file}: ${at}.metadata.${key} — only allowed on type "link"`);
    }
    return;
  }
  const kinds = checkLinkKinds(file, metadata, at, errors);
  if ('allowedEntrySchemaApiIds' in metadata) {
    const ids = metadata.allowedEntrySchemaApiIds;
    if (!Array.isArray(ids)) {
      errors.push(
        `${file}: ${at}.metadata.allowedEntrySchemaApiIds — must be an array of schema apiIds`
      );
    } else if (ids.length === 0) {
      errors.push(
        `${file}: ${at}.metadata.allowedEntrySchemaApiIds — must list at least one schema apiId`
      );
    } else {
      for (const id of ids) {
        if (typeof id !== 'string' || !SCHEMA_API_ID_PATTERN.test(id)) {
          errors.push(
            `${file}: ${at}.metadata.allowedEntrySchemaApiIds — invalid schema apiId "${String(id)}"`
          );
        }
      }
    }
    // Restricting which entry schemas may be picked is meaningless when the
    // field never offers the entry kind at all.
    if (kinds !== null && !kinds.includes('entry')) {
      errors.push(
        `${file}: ${at}.metadata.allowedEntrySchemaApiIds — requires metadata.kinds to include "entry"`
      );
    }
  }
  if ('tree' in metadata) checkLinkTree(file, metadata.tree, kinds, at, placement, errors);
}

const LINK_ASPECT_PATTERN = /^\d+:\d+$/;
const LINK_TREE_DEFAULT_DEPTH = 2;
/** Card kinds that carry no picture of their own: a card of one needs an image
 *  the author uploads, so the declaration must allow `customImage`. */
const LINK_CARD_KINDS_NEEDING_IMAGE = new Set(['page', 'entry', 'url', 'category']);

/**
 * `metadata.tree`, held to what Core's `ValidateLinkMetadata` accepts. `true`
 * means depth 2 with legacy groups, `{}` means the same, `false` and `null`
 * mean off; an object may declare `depth`, `sections` and `cards`. Keys the
 * grammar does not know are ignored, as Core ignores them.
 */
function checkLinkTree(
  file: string,
  tree: unknown,
  kinds: string[] | null,
  at: string,
  placement: LinkPlacement,
  errors: string[]
): void {
  const where = `${file}: ${at}.metadata.tree`;
  if (tree === null || typeof tree === 'boolean') return;
  if (!isRecord(tree)) {
    errors.push(`${where} — must be a boolean or an object`);
    return;
  }
  if (isPresent(tree.enabled) && typeof tree.enabled !== 'boolean') {
    errors.push(`${where}.enabled — must be a boolean`);
  }
  let depth = LINK_TREE_DEFAULT_DEPTH;
  if (tree.depth !== undefined && tree.depth !== null) {
    if (typeof tree.depth !== 'number' || !Number.isInteger(tree.depth)) {
      errors.push(`${where}.depth — must be 1 or 2`);
      return;
    }
    // Core reads a depth of 0 as the default, 2.
    if (tree.depth !== 0) depth = tree.depth;
  }
  if (depth !== 1 && depth !== LINK_TREE_DEFAULT_DEPTH) {
    errors.push(`${where}.depth — must be 1 or 2 (got ${depth})`);
    return;
  }
  const sections = tree.sections ?? null;
  const cards = tree.cards ?? null;
  if ((sections !== null || cards !== null) && depth !== LINK_TREE_DEFAULT_DEPTH) {
    errors.push(`${where} — sections and cards require depth 2`);
  }
  if (sections !== null) checkLinkTreeSections(where, sections, errors);
  if (cards !== null) {
    if (placement === 'nested') {
      errors.push(
        `${where}.cards — only allowed on a top-level link field or the link item of a top-level list`
      );
    }
    checkLinkTreeCards(where, cards, kinds, errors);
  }
}

function checkLinkTreeSections(where: string, sections: unknown, errors: string[]): void {
  if (!isRecord(sections)) {
    errors.push(`${where}.sections — must be an object`);
    return;
  }
  checkTreeMax(`${where}.sections.max`, sections.max, errors);
  for (const key of ['headingLink', 'seeAll']) {
    if (isPresent(sections[key]) && typeof sections[key] !== 'boolean') {
      errors.push(`${where}.sections.${key} — must be a boolean`);
    }
  }
}

function checkLinkTreeCards(
  where: string,
  cards: unknown,
  kinds: string[] | null,
  errors: string[]
): void {
  if (!isRecord(cards)) {
    errors.push(`${where}.cards — must be an object`);
    return;
  }
  checkTreeMax(`${where}.cards.max`, cards.max, errors);
  const allowed: readonly string[] = kinds ?? LINK_KINDS;
  let cardKinds = allowed;
  if (cards.kinds !== undefined && cards.kinds !== null) {
    if (!Array.isArray(cards.kinds) || cards.kinds.some((kind) => typeof kind !== 'string')) {
      errors.push(`${where}.cards.kinds — must be an array of link kinds`);
    } else {
      const declared = cards.kinds as string[];
      for (const kind of declared) {
        if (!allowed.includes(kind)) {
          errors.push(
            `${where}.cards.kinds — "${kind}" is not one of the field's metadata.kinds (cards.kinds must be a subset of it)`
          );
        }
      }
      if (declared.length > 0) cardKinds = declared;
    }
  }
  if (cards.aspect !== undefined && cards.aspect !== null) {
    if (typeof cards.aspect !== 'string') {
      errors.push(`${where}.cards.aspect — must be a string like "4:5"`);
    } else if (cards.aspect !== '' && !LINK_ASPECT_PATTERN.test(cards.aspect)) {
      errors.push(`${where}.cards.aspect — must look like 4:5 (got "${cards.aspect}")`);
    }
  }
  if (isPresent(cards.customImage) && typeof cards.customImage !== 'boolean') {
    errors.push(`${where}.cards.customImage — must be a boolean`);
  } else if (
    cards.customImage !== true &&
    cardKinds.some((kind) => LINK_CARD_KINDS_NEEDING_IMAGE.has(kind))
  ) {
    errors.push(
      `${where}.cards.customImage — required when cards may be a page, entry, url or category (declare cards.kinds, or customImage: true)`
    );
  }
}

/** Core decodes an explicit `null` into a Go bool as a no-op, so it means the
 *  same as an absent key. */
function isPresent(value: unknown): boolean {
  return value !== undefined && value !== null;
}

function checkTreeMax(at: string, value: unknown, errors: string[]): void {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1) {
    errors.push(`${at} — must be an integer of at least 1`);
  }
}

/** The declared kinds, or null when the field declares none (which means all
 *  six) or declared something unusable. */
function checkLinkKinds(
  file: string,
  metadata: Record<string, unknown>,
  at: string,
  errors: string[]
): string[] | null {
  if (!('kinds' in metadata)) return null;
  const kinds = metadata.kinds;
  if (!Array.isArray(kinds)) {
    errors.push(`${file}: ${at}.metadata.kinds — must be an array of link kinds`);
    return null;
  }
  if (kinds.length === 0) {
    errors.push(`${file}: ${at}.metadata.kinds — must list at least one kind`);
    return null;
  }
  const seen = new Set<string>();
  let valid = true;
  for (const kind of kinds) {
    if (typeof kind !== 'string' || !LINK_KIND_SET.has(kind)) {
      errors.push(`${file}: ${at}.metadata.kinds — unknown kind "${String(kind)}"`);
      valid = false;
    } else if (seen.has(kind)) {
      errors.push(`${file}: ${at}.metadata.kinds — duplicate kind "${kind}"`);
      valid = false;
    } else {
      seen.add(kind);
    }
  }
  return valid ? (kinds as string[]) : null;
}

// A `showWhen` sibling has to be something an author picks from a small,
// knowable set of values — Core evaluates visibility against the stored value,
// and Studio hides the editor for a field whose condition does not hold.
const SHOW_WHEN_SIBLING_TYPES = new Set(['select', 'bool', 'string']);

/** Every field in one field set, plus the field sets nested under it. */
function checkFieldSetVisibility(
  file: string,
  fields: Array<Record<string, unknown>>,
  path: string,
  errors: string[],
  depth = 1
): void {
  if (depth > MAX_COMPOSITE_DEPTH + 1) return;
  const siblings = new Map<string, Record<string, unknown>>();
  for (const field of fields) {
    if (isRecord(field)) siblings.set(String(field.fieldId ?? ''), field);
  }
  fields.forEach((field, index) => {
    if (!isRecord(field)) return;
    checkFieldVisibility(file, field, siblings, `${path}[${index}]`, errors);
    checkNestedVisibility(file, field, `${path}[${index}]`, errors, depth);
  });
}

function checkNestedVisibility(
  file: string,
  field: Record<string, unknown>,
  at: string,
  errors: string[],
  depth: number
): void {
  const metadata = isRecord(field.metadata) ? field.metadata : null;
  if (metadata === null) return;
  if (Array.isArray(metadata.fields)) {
    checkFieldSetVisibility(
      file,
      metadata.fields.filter(isRecord),
      `${at}.metadata.fields`,
      errors,
      depth + 1
    );
  }
  // A list's item is one field on its own; the set a condition inside it
  // resolves against is the item's own children, not the list's neighbours.
  if (isRecord(metadata.item)) {
    const item = metadata.item;
    const itemPath = `${at}.metadata.item`;
    checkFieldVisibility(
      file,
      item,
      new Map([[String(item.fieldId ?? ''), item]]),
      itemPath,
      errors
    );
    checkNestedVisibility(file, item, itemPath, errors, depth + 1);
  }
}

/**
 * The half of the `showWhen` grammar JSON Schema cannot express, and the point
 * where `equals` sugar is normalized away: the manifest always carries `in`.
 * Core's manifest ingest re-validates the same rules and refuses a manifest
 * that breaks one, naming the field.
 */
function checkFieldVisibility(
  file: string,
  field: Record<string, unknown>,
  siblings: Map<string, Record<string, unknown>>,
  at: string,
  errors: string[]
): void {
  const showWhen = field.showWhen;
  // Absent, or a shape AJV already refused — never report it twice.
  if (showWhen === undefined || !isRecord(showWhen)) return;
  const listed = Array.isArray(showWhen.in) ? (showWhen.in as string[]) : null;
  const equals = typeof showWhen.equals === 'string' ? showWhen.equals : null;
  if ((listed === null) === (equals === null)) {
    errors.push(`${file}: ${at}.showWhen — set exactly one of "in" or "equals"`);
    return;
  }
  const values = listed ?? [equals as string];
  if (values.length === 0) {
    errors.push(`${file}: ${at}.showWhen.in — must list at least one value`);
    return;
  }
  const siblingId = String(showWhen.field ?? '');
  if (siblingId === String(field.fieldId ?? '')) {
    errors.push(`${file}: ${at}.showWhen.field — a field cannot depend on itself`);
    return;
  }
  const sibling = siblings.get(siblingId);
  if (sibling === undefined) {
    errors.push(`${file}: ${at}.showWhen.field — references unknown sibling "${siblingId}"`);
    return;
  }
  const siblingType = String(sibling.type ?? '');
  if (!SHOW_WHEN_SIBLING_TYPES.has(siblingType)) {
    errors.push(
      `${file}: ${at}.showWhen.field — sibling "${siblingId}" must be a select, bool or string field (got "${siblingType}")`
    );
    return;
  }
  // No chains: one hop keeps "is this field visible?" answerable from the
  // entry's own values without walking a graph that could also cycle.
  if (sibling.showWhen !== undefined) {
    errors.push(
      `${file}: ${at}.showWhen.field — sibling "${siblingId}" carries showWhen itself; conditions do not chain`
    );
    return;
  }
  if (siblingType === 'select') {
    const options =
      isRecord(sibling.metadata) && Array.isArray(sibling.metadata.options)
        ? sibling.metadata.options
        : null;
    if (options !== null) {
      const unknown = values.filter((value) => !options.includes(value));
      for (const value of unknown) {
        errors.push(
          `${file}: ${at}.showWhen.in — "${value}" is not an option of sibling "${siblingId}"`
        );
      }
      if (unknown.length > 0) return;
    }
  }
  field.showWhen = { field: siblingId, in: values };
}

/** The field types that hold price tokens (WS-1474), and so the only ones `allowPrices` may name. */
const PRICE_FIELD_TYPES = new Set(['string', 'text', 'rich-text']);

/**
 * `allowPrices` is a text field's own setting: Core allows price tokens in every text field of a
 * theme block, and `false` opts one out. At any depth (a list item's or composite's fields too) it
 * must be a boolean on `string`, `text` or `rich-text`.
 */
function priceFieldChecks(
  file: string,
  fields: Array<Record<string, unknown>>,
  at: string,
  errors: string[]
): void {
  fields.forEach((field, index) => {
    const where = `${at}[${index}]`;
    if ('allowPrices' in field) {
      if (typeof field.allowPrices !== 'boolean') {
        errors.push(`${file}: ${where}.allowPrices — must be a boolean`);
      } else if (!PRICE_FIELD_TYPES.has(String(field.type))) {
        errors.push(
          `${file}: ${where}.allowPrices — only allowed on type "string", "text" or "rich-text" (got "${String(field.type)}")`
        );
      }
    }
    const metadata = isRecord(field.metadata) ? field.metadata : {};
    if (Array.isArray(metadata.fields)) {
      priceFieldChecks(file, metadata.fields.filter(isRecord), `${where}.metadata.fields`, errors);
    }
    if (isRecord(metadata.item)) {
      priceFieldChecks(file, [metadata.item], `${where}.metadata.item`, errors);
    }
  });
}

function compositeDepth(field: Record<string, unknown>, depth = 1): number {
  const metadata = field.metadata;
  if (typeof metadata !== 'object' || metadata === null || Array.isArray(metadata)) return depth;
  const children: Array<Record<string, unknown>> = [];
  const meta = metadata as Record<string, unknown>;
  if (Array.isArray(meta.fields)) {
    children.push(...meta.fields.filter(isRecord));
  }
  if (isRecord(meta.item)) children.push(meta.item);
  return children.reduce((max, child) => Math.max(max, compositeDepth(child, depth + 1)), depth);
}

function readTokens(themeDir: string, errors: string[]): ThemeManifest['tokens'] {
  const path = join(themeDir, 'tokens.json');
  if (!existsSync(path)) return { colors: {}, containers: {} };
  const parsed = readJsonObject(path, themeDir, errors);
  if (parsed === null) return { colors: {}, containers: {} };
  try {
    const normalized = normalizeThemeDesignTokens(parsed);
    if (
      !Object.prototype.hasOwnProperty.call(parsed, 'containers') &&
      !Object.prototype.hasOwnProperty.call(parsed, 'allowCustomColors')
    ) {
      return {
        colors: Object.fromEntries(
          Object.keys(normalized.colors)
            .sort()
            .map((id) => [id, normalized.colors[id]!.value])
        ),
        fonts: sortedStringRecord(parsed.fonts),
        spacing: sortedStringRecord(parsed.spacing),
      };
    }
    return normalized;
  } catch (error) {
    if (error instanceof DesignTokenValidationError) {
      errors.push(`tokens.json: ${error.path || '(root)'} — ${error.code}`);
    } else {
      errors.push(
        `tokens.json: invalid design tokens — ${error instanceof Error ? error.message : String(error)}`
      );
    }
    return { colors: {}, containers: {} };
  }
}

function readLooks(
  themeDir: string,
  tokens: ThemeManifest['tokens'],
  errors: string[]
): ManifestLooks | undefined {
  const path = join(themeDir, 'looks.json');
  if (!existsSync(path)) return undefined;
  const parsed = readJsonObject(path, themeDir, errors);
  return parsed === null ? undefined : validateLooks(parsed, tokens, errors);
}

/**
 * The theme's looks before any scan, for an adapter that needs them while it is set up. `undefined`
 * when the theme has none or `looks.json` is wrong, which the scan then refuses the build for.
 */
export function readThemeLooks(themeDir: string): ManifestLooks | undefined {
  const errors: string[] = [];
  const looks = readLooks(themeDir, readTokens(themeDir, errors), errors);
  return errors.length === 0 ? looks : undefined;
}

function sortedStringRecord(value: unknown): Record<string, string> {
  if (!isRecord(value)) return {};
  return Object.fromEntries(
    Object.keys(value)
      .sort()
      .map((key) => [key, value[key] as string])
  );
}

/**
 * Reads the theme's `i18n/<tag>.json` message catalogue (siblings of
 * `tokens.json`), flattens nested objects of strings into dotted keys, and
 * validates key grammar/length, value type/length, the locale and key-count
 * bounds, the locale file's name, and that every non-default locale's keys
 * are a subset of the default locale's. Returns `undefined` — not an empty
 * catalogue — when the theme has no `i18n/` directory, so a theme that ships
 * no texts keeps emitting a manifest an older Core already accepts.
 *
 * The default locale is the one the theme declares under package.json's own
 * `eldra.defaultLocale` key (beside `name`/`version`, read above); when the
 * theme declares none, it falls back to `en-US` when that locale ships a
 * file, else the alphabetically first locale file.
 */
function readMessages(
  themeDir: string,
  packageJson: Record<string, unknown> | null,
  errors: string[]
): ThemeMessages | undefined {
  const i18nDir = join(themeDir, 'i18n');
  if (!existsSync(i18nDir) || !statSync(i18nDir).isDirectory()) return undefined;

  const fileNames = readdirSync(i18nDir)
    .filter((name) => statSync(join(i18nDir, name)).isFile())
    .sort((a, b) => a.localeCompare(b));
  if (fileNames.length === 0) {
    errors.push('i18n: directory contains no locale files');
    return undefined;
  }
  if (fileNames.length > MAX_MESSAGE_LOCALES) {
    errors.push(`i18n: contains ${fileNames.length} locale files — exceeds ${MAX_MESSAGE_LOCALES}`);
  }

  const locales: Record<string, Record<string, string>> = {};
  const validTags: string[] = [];
  for (const fileName of fileNames.slice(0, MAX_MESSAGE_LOCALES)) {
    const relFile = `i18n/${fileName}`;
    const tag = fileName.endsWith('.json') ? fileName.slice(0, -'.json'.length) : fileName;
    if (!fileName.endsWith('.json') || !LOCALE_TAG_PATTERN.test(tag)) {
      errors.push(
        `${relFile}: file name — must be a BCP-47 locale tag in canonical "ll-RR" form with a .json extension (e.g. "en-US.json")`
      );
      continue;
    }
    const parsed = readJsonObject(join(i18nDir, fileName), themeDir, errors);
    if (parsed === null) continue;
    const flattened: Record<string, string> = {};
    flattenMessages(relFile, parsed, '', flattened, errors);
    const keyCount = Object.keys(flattened).length;
    if (keyCount > MAX_MESSAGE_KEYS) {
      errors.push(`${relFile}: contains ${keyCount} keys — exceeds ${MAX_MESSAGE_KEYS}`);
    }
    locales[tag] = flattened;
    validTags.push(tag);
  }
  if (validTags.length === 0) return undefined;

  const defaultLocale = resolveDefaultLocale(packageJson, validTags, errors);
  const defaultKeys = new Set(Object.keys(locales[defaultLocale] ?? {}));
  for (const tag of validTags) {
    if (tag === defaultLocale) continue;
    for (const key of Object.keys(locales[tag]!)) {
      if (!defaultKeys.has(key)) {
        errors.push(
          `i18n/${tag}.json: "${key}" is not a key of the default locale "${defaultLocale}"`
        );
        break; // name only the first offending key, per the contract
      }
    }
  }

  return { defaultLocale, locales };
}

/** The theme's declared `eldra.defaultLocale`, validated against the locale
 * files actually present; falls back to `en-US` (if shipped) else the
 * alphabetically first locale tag when undeclared or invalid. */
function resolveDefaultLocale(
  packageJson: Record<string, unknown> | null,
  validTags: string[],
  errors: string[]
): string {
  const declared = isRecord(packageJson?.eldra) ? packageJson.eldra.defaultLocale : undefined;
  if (declared !== undefined) {
    if (typeof declared !== 'string' || !LOCALE_TAG_PATTERN.test(declared)) {
      errors.push(
        `package.json: eldra.defaultLocale — must be a BCP-47 locale tag in canonical "ll-RR" form (got ${JSON.stringify(declared)})`
      );
    } else if (!validTags.includes(declared)) {
      errors.push(`package.json: eldra.defaultLocale — no i18n/${declared}.json file`);
    } else {
      return declared;
    }
  }
  if (validTags.includes('en-US')) return 'en-US';
  return [...validTags].sort((a, b) => a.localeCompare(b))[0]!;
}

/** Flattens one locale file's nested JSON object of strings into dotted keys,
 * validating each key's grammar/length and each value's type/length along the
 * way. A key or value that fails its own rule is skipped (not written), so
 * one bad entry does not stop the rest of the file from being reported. */
function flattenMessages(
  file: string,
  node: Record<string, unknown>,
  prefix: string,
  out: Record<string, string>,
  errors: string[]
): void {
  for (const key of Object.keys(node)) {
    const value = node[key];
    const path = prefix === '' ? key : `${prefix}.${key}`;
    if (isRecord(value)) {
      flattenMessages(file, value, path, out, errors);
      continue;
    }
    if (!MESSAGE_KEY_PATTERN.test(path) || path.length > MAX_MESSAGE_KEY_LENGTH) {
      errors.push(
        `${file}: "${path}" — key must match ${MESSAGE_KEY_PATTERN} and be at most ${MAX_MESSAGE_KEY_LENGTH} characters`
      );
      continue;
    }
    if (typeof value !== 'string') {
      const got = value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value;
      errors.push(`${file}: "${path}" — value must be a string (got ${got})`);
      continue;
    }
    if (codePointLength(value) > MAX_MESSAGE_VALUE_LENGTH) {
      errors.push(`${file}: "${path}" — value exceeds ${MAX_MESSAGE_VALUE_LENGTH} characters`);
      continue;
    }
    out[path] = value;
  }
}

function validateRoutes(routes: ManifestRoute[], errors: string[]): void {
  routes.forEach((route, index) => {
    const value = route as Partial<ManifestRoute> & { kind?: unknown };
    if (typeof value.pattern !== 'string' || value.pattern.length === 0) {
      errors.push(`routes[${index}].pattern — must be a non-empty string`);
    }
    if (value.kind !== 'page' && value.kind !== 'entry') {
      errors.push(`routes[${index}].kind — must be "page" or "entry"`);
      return;
    }
    if (value.kind === 'entry') {
      if (typeof value.schemaApiId !== 'string' || value.schemaApiId.length === 0) {
        errors.push(`routes[${index}].schemaApiId — required for entry routes`);
      }
      if (typeof value.field !== 'string' || value.field.length === 0) {
        errors.push(`routes[${index}].field — required for entry routes`);
      }
    } else if (value.schemaApiId !== undefined || value.field !== undefined) {
      errors.push(`routes[${index}] — page routes must not set schemaApiId or field`);
    }
  });
}

function resolvePackageVersion(themeDir: string, packageName: string): string {
  try {
    const require = createRequire(join(themeDir, 'package.json'));
    let directory = dirname(require.resolve(packageName));
    for (;;) {
      const packagePath = join(directory, 'package.json');
      if (existsSync(packagePath)) {
        const packageJson = JSON.parse(readFileSync(packagePath, 'utf8')) as { version?: unknown };
        return typeof packageJson.version === 'string' ? packageJson.version : '0.0.0';
      }
      const parent = dirname(directory);
      if (parent === directory) return '0.0.0';
      directory = parent;
    }
  } catch {
    return '0.0.0';
  }
}

/** The theme's declared `eldra.themeId`: the stable identity Core stores the
 * theme's block schemas and entries under (`<themeId>:<apiId>`), independent of
 * the npm package name. Required; there is no derivation from `name`. Returns
 * an empty string after reporting an error, so the caller still builds the
 * rest of the manifest and every problem is reported in one pass. */
function readThemeId(packageJson: Record<string, unknown> | null, errors: string[]): string {
  const declared = isRecord(packageJson?.eldra) ? packageJson.eldra.themeId : undefined;
  if (declared === undefined) {
    errors.push(
      'package.json: eldra.themeId — required; set "eldra": { "themeId": "<id>" } (lower-case letters, digits and hyphens, 2 to 49 characters, starting with a letter)'
    );
    return '';
  }
  if (typeof declared !== 'string' || !THEME_ID_PATTERN.test(declared)) {
    errors.push(
      `package.json: eldra.themeId — must match ${THEME_ID_PATTERN} (lower-case letters, digits and hyphens, 2 to 49 characters, starting with a letter; got ${JSON.stringify(declared)})`
    );
    return '';
  }
  if (RESERVED_THEME_IDS.includes(declared)) {
    errors.push(`package.json: eldra.themeId — "${declared}" is reserved`);
    return '';
  }
  return declared;
}

function sanitizeThemeName(name: string): string {
  return (name.split('/').pop() ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 49);
}

/** Whether a `relation` names something an editor can actually pick: at least
 *  one semantic tag, catalog products, or catalog collections. Only values the
 *  closed AJV schema already accepted reach here, so a non-empty
 *  `allowedTagIds` array and boolean flags are the only shapes to weigh. */
function namesARelationTarget(relation: Record<string, unknown>): boolean {
  const tags = relation.allowedTagIds;
  return (
    (Array.isArray(tags) && tags.length > 0) ||
    relation.allowProducts === true ||
    relation.allowCollections === true
  );
}

function toRelative(themeDir: string, path: string): string {
  return relative(themeDir, path).split('\\').join('/');
}

export type {
  DeclaredTemplateSeed,
  EldraThemeOptions,
  ManifestLooks,
  ManifestRoute,
  ManifestTemplateSeed,
  ScanOptions,
  ScanResult,
  ThemeManifest,
} from './types';

function previousBlocks(
  manifest: ScanOptions['previousManifest'],
  errors: string[]
): Map<string, BlockDefinition> {
  const result = new Map<string, BlockDefinition>();
  if (manifest === undefined) return result;
  // The local history is the manifest a previous build wrote; only `blocks` is read.
  if (!isRecord(manifest) || manifest.manifestVersion !== 2 || !Array.isArray(manifest.blocks)) {
    const found = isRecord(manifest) ? JSON.stringify(manifest.manifestVersion) : 'no object';
    errors.push(
      `previous manifest: .eldra/manifest.json — expected manifestVersion 2 and a blocks array (got ${found}); ` +
        'if it is newer, update the @eldrajs packages, otherwise delete the file and rebuild'
    );
    return result;
  }
  for (const [index, value] of manifest.blocks.entries()) {
    const at = `previous manifest: blocks[${index}]`;
    if (!isRecord(value)) {
      errors.push(`${at} — invalid block`);
      continue;
    }
    const { mock: _mock, previewImage: _preview, ...block } = value;
    if (!validateBlockJson(block)) {
      errors.push(`${at} — invalid block definition`);
      continue;
    }
    const definition = block as unknown as BlockDefinition;
    if (!definition.fields.every((field) => validMigrationFieldShape(field))) {
      errors.push(`${at} — invalid recursive field storage shape`);
      continue;
    }
    if (result.has(definition.apiId)) errors.push(`${at} — duplicate block apiId`);
    semanticChecks(at, block, errors);
    migrationChecks(at, definition, undefined, errors);
    result.set(definition.apiId, definition);
  }
  return result;
}

// The plugin reads before overwriting; standalone scans opt in explicitly.
// Reuse the same duplicate-key-aware parser as block.json.
export function readPreviousManifest(
  themeDir: string,
  errors: string[]
): ThemeManifest | undefined {
  const path = join(themeDir, '.eldra', 'manifest.json');
  if (!existsSync(path)) return undefined;
  if (statSync(path).size > MAX_MANIFEST_BYTES) {
    errors.push('previous manifest: .eldra/manifest.json exceeds 2 MB');
    return undefined;
  }
  const parsed = readJsonObject(path, themeDir, errors);
  return parsed === null ? undefined : (parsed as unknown as ThemeManifest);
}

/**
 * The scan a build makes at `buildStart`, from the plugin's own options: the previous
 * `.eldra/manifest.json` read as history, every `DeclaredValue` resolved now, and `framework`
 * defaulted to `vite`. Errors reading the history come first in `errors`. The one code path from
 * `EldraThemeOptions` to a manifest: `eldraTheme()` calls it, and so does `eldra-theme manifest`,
 * which is what keeps that command's dry run identical to a build's manifest.
 */
export function scanThemeOptions(options: EldraThemeOptions, themeDir: string): ScanResult {
  const historyErrors: string[] = [];
  const previousManifest = readPreviousManifest(themeDir, historyErrors);
  const scan = scanTheme({
    previousManifest,
    themeDir,
    framework: options.framework ?? 'vite',
    routes: options.routes,
    customPages: options.customPages,
    // Resolved on every scan: see `DeclaredValue`.
    templates: resolveDeclared(options.templates),
    templateRoles: resolveDeclared(options.templateRoles),
    formSeeds: resolveDeclared(options.formSeeds),
    dataTypeSeeds: resolveDeclared(options.dataTypeSeeds),
    breakpoints: options.breakpoints,
    capabilities: options.capabilities,
  });
  scan.errors.unshift(...historyErrors);
  return scan;
}

/** `.eldra/manifest.json`'s bytes, exactly as a build writes and emits them. */
export function serializeManifest(manifest: ThemeManifest): string {
  return `${JSON.stringify(manifest, null, 2)}\n`;
}
