import { isBlockFieldSelect } from './blockFields';
import type { EntryDoc } from './clientTypes';
import {
  generateLayoutCss,
  layoutNodeClass,
  LayoutValidationError,
  normalizeLayoutDocument,
  type LayoutBreakpoints,
  type LayoutContainerNode,
  type LayoutNode,
  type LayoutRenderNode,
  type LayoutStyle,
} from './layout';
import { looksLikeSelectValue, selectValue } from './selectValue';
import { registeredBlockApiId } from './themeId';
import {
  decorateReusableIdentity,
  expandReusablePlacements,
  type ReusableComponentPlacement,
  type ReusableComponentProjection,
  type ReusableRenderIdentity,
} from './reusableExpansion';

export type {
  ReusableComponentPlacement,
  ReusableComponentProjection,
  ReusableRenderIdentity,
} from './reusableExpansion';

export interface TemplateBlockFieldDefinition {
  fieldId: string;
  default?: unknown;
}

export interface TemplateBlockDefinition {
  apiId: string;
  fields: readonly TemplateBlockFieldDefinition[];
  // Historical top-level field renames (from -> to), already flattened across
  // every `migrations[].renames` step and chain-resolved (a->b then b->c
  // yields { a: 'c', b: 'c' }). Built by `buildTemplateBlockRenames` from a
  // block's raw `migrations` array so a template-block node written against a
  // field's old name still resolves — Core rewrites the stored bindings
  // separately, but an un-migrated route template must keep rendering too.
  renames?: Readonly<Record<string, string>>;
}

/**
 * Flattens a block's `migrations` array (each step's `renames: [{ from, to
 * }]`) into one `from -> to` map, applied in ascending `version` order with
 * chains resolved: a step renaming `a -> b` followed by one renaming `b -> c`
 * yields `{ a: 'c', b: 'c' }`, so every historical name for a field resolves
 * straight to its current one. `migrations` is untrusted input (a manifest
 * read at runtime) — any entry that is not a well-formed `{ version: number,
 * renames: Array<{ from: string, to: string }> }` step is ignored rather than
 * thrown on, and malformed rename pairs within an otherwise valid step are
 * skipped the same way.
 */
export function buildTemplateBlockRenames(migrations: unknown): Readonly<Record<string, string>> {
  const renames: Record<string, string> = {};
  if (!Array.isArray(migrations)) return renames;
  const steps = migrations
    .filter(
      (step): step is { version: number; renames: unknown[] } =>
        isRecord(step) && typeof step.version === 'number' && Array.isArray(step.renames)
    )
    .sort((a, b) => a.version - b.version);
  for (const step of steps) {
    for (const entry of step.renames) {
      if (!isRecord(entry)) continue;
      const { from, to } = entry as { from?: unknown; to?: unknown };
      if (typeof from !== 'string' || typeof to !== 'string' || from === '' || to === '') continue;
      for (const key of Object.keys(renames)) {
        if (renames[key] === from) renames[key] = to;
      }
      renames[from] = to;
    }
  }
  return renames;
}

export type TemplateBlockNode = {
  id: string;
  type: 'template-block';
  apiId: string;
  entryId?: string;
  bindings?: Record<string, string>;
  templates?: Record<string, string>;
};

// A route template holds `template-block` leaves, reusable placements (the
// same node a page carries) and, once those placements are expanded, the
// ordinary blocks of the component behind each one.
export type TemplateLayoutNode =
  | TemplateBlockNode
  | ReusableComponentPlacement
  | Extract<LayoutNode, { type: 'block' }>
  | {
      id: string;
      type: 'flex';
      children: TemplateLayoutNode[];
      style?: LayoutStyle;
      layout: Extract<LayoutNode, { type: 'flex' }>['layout'];
    }
  | {
      id: string;
      type: 'grid';
      children: TemplateLayoutNode[];
      style?: LayoutStyle;
      layout: Extract<LayoutNode, { type: 'grid' }>['layout'];
    };

export type TemplateLayoutDocument = {
  version: 1;
  root: Extract<TemplateLayoutNode, { type: 'flex' | 'grid' }>;
};

// Every rendered node carries the reusable render identity pages carry: its
// authored `id`, the `renderId` the DOM and CSS are keyed by, and — for a node
// that came out of an expanded component — the `placementId` that owns it.
export type TemplateLayoutRenderNode =
  | ({
      id: string;
      type: 'template-block';
      apiId: string;
      entry: EntryDoc;
      className: string;
    } & ReusableRenderIdentity)
  | (Extract<LayoutRenderNode, { type: 'block' }> & ReusableRenderIdentity)
  | (Omit<Extract<TemplateLayoutNode, { type: 'flex' }>, 'children'> &
      ReusableRenderIdentity & {
        className: string;
        children: TemplateLayoutRenderNode[];
      })
  | (Omit<Extract<TemplateLayoutNode, { type: 'grid' }>, 'children'> &
      ReusableRenderIdentity & {
        className: string;
        children: TemplateLayoutRenderNode[];
      });

export interface TemplateLayoutRenderModel {
  document: TemplateLayoutDocument;
  root: Extract<TemplateLayoutRenderNode, { type: 'flex' | 'grid' }>;
  css: string;
}

export interface TemplateLayoutContext {
  entry: EntryDoc;
  blockEntries?: readonly EntryDoc[];
  blockCatalog: Readonly<Record<string, TemplateBlockDefinition>>;
  allowedContainerIds?: ReadonlySet<string>;
  breakpoints?: LayoutBreakpoints;
  // The template read's projection of the components its placements bind to.
  // Absent is an empty projection, so a placement fails closed the same way a
  // page's does when its component is missing.
  reusableComponentProjection?: ReusableComponentProjection;
  /**
   * Told about each `template-block` that cannot be built (an unknown block, an undeclared target, a
   * malformed path), which is then left out and the rest of the page rendered. Without it such a
   * block fails the whole layout.
   */
  onInvalidBlock?: (block: InvalidTemplateBlock) => void;
}

/** A `template-block` left out of the page, and why. */
export interface InvalidTemplateBlock {
  id: string;
  apiId: string;
  issue: LayoutValidationError['issue'];
}

const API_ID = /^[a-z][a-z0-9-]{1,48}$/;
const FIELD_ID = /^[a-z][a-zA-Z0-9]{0,48}$/;
// A canonical non-negative list index: `0`, or digits with no leading zero.
// `-1`, `01` and `1a` are field names that happen to look numeric, not indices.
const LIST_INDEX = /^(?:0|[1-9][0-9]*)$/;
const TARGET_FIELD_PATH = /^[a-z][a-zA-Z0-9]{0,48}(?:\.(?:[a-z][a-zA-Z0-9]{0,48}|0|[1-9][0-9]*))*$/;
const MAX_BINDINGS = 100;
const MAX_TEMPLATE_BYTES = 2048;
const MAX_TEMPLATE_TOKENS = 32;
const TEMPLATE_TOKEN = /\{\{\s*([a-z][a-zA-Z0-9]*(?:\.[a-z][a-zA-Z0-9]*)*)\s*\}\}/g;

type TemplatePlacement = {
  apiId: string;
  entryId?: string;
  bindings: Record<string, string>;
  templates: Record<string, string>;
  entry: EntryDoc;
};

export function createTemplateLayoutRenderModel(
  value: unknown,
  context: TemplateLayoutContext
): TemplateLayoutRenderModel {
  if (!isRecord(value) || value.version !== 1) fail('/version', 'INVALID_VALUE');
  const placements = new Map<string, TemplatePlacement>();
  let sequence = 0;
  const transformed = transformNode(value.root, '/root', context, placements, () => {
    sequence += 1;
    return `00000000-0000-4000-8000-${String(sequence).padStart(12, '0')}`;
  });
  if (transformed === null || transformed.type === 'block') fail('/root/type', 'INVALID_VALUE');
  // The placements left by `transformNode` are expanded against the projection
  // by the same implementation page layouts use, so a component renders — and
  // fails — identically wherever it is placed. The component's own blocks
  // carry their real entry ids, which is why the allowlist is collected after
  // expansion rather than before it.
  const expansion = expandReusablePlacements({
    root: transformed,
    path: '/root',
    projection: context.reusableComponentProjection ?? { bindings: [], revisions: [] },
    allowReusable: true,
    ...(context.allowedContainerIds === undefined
      ? {}
      : { allowedContainerIds: context.allowedContainerIds }),
  });
  const expanded = expansion.root as LayoutNode;
  const normalized = normalizeLayoutDocument(
    { version: 1, root: expanded },
    new Set(collectEntryIds(expanded)),
    context.allowedContainerIds
  );
  const document = restoreTemplateDocument(normalized.document.root, placements);
  return {
    document: { version: 1, root: document },
    root: decorateReusableIdentity(
      renderTemplateNode(document, placements),
      expansion.identities
    ) as Extract<TemplateLayoutRenderNode, { type: 'flex' | 'grid' }>,
    css: generateLayoutCss(normalized.document, undefined, undefined, context.breakpoints),
  };
}

function transformNode(
  value: unknown,
  path: string,
  context: TemplateLayoutContext,
  placements: Map<string, TemplatePlacement>,
  nextEntryId: () => string
): LayoutNode | ReusableComponentPlacement | null {
  if (!isRecord(value)) fail(path, 'INVALID_TYPE');
  if (value.type === 'template-block') {
    try {
      return transformTemplateBlock(value, path, context, placements, nextEntryId);
    } catch (error) {
      if (context.onInvalidBlock === undefined || !(error instanceof LayoutValidationError)) {
        throw error;
      }
      context.onInvalidBlock({
        id: typeof value.id === 'string' ? value.id : '',
        apiId: typeof value.apiId === 'string' ? value.apiId : '',
        issue: error.issue,
      });
      return null;
    }
  }
  if (value.type === 'reusable') {
    // Never the root, and closed to anything but the three keys a placement
    // has. Everything else about it — the component id, the binding, the
    // revision — is the shared expansion's to check, so a template and a page
    // report the same issue for the same node.
    if (path === '/root') fail(`${path}/type`, 'INVALID_VALUE');
    exactKeys(value, ['id', 'type', 'componentId'], path);
    return value as unknown as ReusableComponentPlacement;
  }
  // A `block` node is legitimate in a route template, from two directions: the
  // public read arrives with every placement already replaced by the
  // component's own container of blocks (Core expands and redacts it exactly as
  // it does a page's), and the preview read's placements become the same blocks
  // a few lines above, through `expandReusablePlacements`. Neither registers a
  // `TemplatePlacement`, so `restoreTemplateDocument` leaves it a block and
  // `renderTemplateNode` renders it like any page block. Nothing is validated
  // here on purpose: the whole transformed document goes through
  // `normalizeLayoutDocument` next, which is where the page block-node rules
  // (closed keys, a required uuid `entryId` inside the allowlist, never the
  // root) live — so both shapes are held to one implementation of them.
  if (value.type !== 'flex' && value.type !== 'grid') {
    return value as unknown as LayoutNode;
  }
  if (!Array.isArray(value.children)) return value as unknown as LayoutNode;
  return {
    ...value,
    children: value.children
      .map((child, index) =>
        transformNode(child, `${path}/children/${index}`, context, placements, nextEntryId)
      )
      .filter((child) => child !== null),
  } as LayoutContainerNode;
}

// Rewrites the keys of a raw `bindings`/`templates` object so a key written
// against a field's historical name resolves to its current one before
// validation — an un-migrated route template (Core rewrites the stored
// document separately, but not synchronously with a block's own redeploy)
// must keep rendering rather than fail closed on a since-renamed field.
// Works on a copy; never mutates the caller's document. Only the head (the
// segment before the first `.`) is ever renamed — a nested field itself is
// never a top-level migration target. A key that is already declared is left
// alone even if it also happens to be a rename source (a redeclared field
// wins). Two source keys resolving to the same target key is a collision:
// left for `normalizeBindings`/`normalizeTemplates` to reject, since both
// still enforce `validTargetPath` and dedupe against the sibling bindings.
function resolveRenamedKeys(
  value: unknown,
  path: string,
  container: 'bindings' | 'templates',
  declared: ReadonlySet<string>,
  renames: Readonly<Record<string, string>>
): unknown {
  if (!isRecord(value)) return value;
  const rewritten: Record<string, unknown> = {};
  const sourcesByTarget = new Map<string, string[]>();
  for (const key of Object.keys(value)) {
    const dot = key.indexOf('.');
    const head = dot === -1 ? key : key.slice(0, dot);
    const rest = dot === -1 ? '' : key.slice(dot);
    const renamed = !declared.has(head) && Object.hasOwn(renames, head) ? renames[head] : undefined;
    const newKey = renamed === undefined ? key : renamed + rest;
    rewritten[newKey] = value[key];
    const sources = sourcesByTarget.get(newKey);
    if (sources === undefined) sourcesByTarget.set(newKey, [key]);
    else sources.push(key);
  }
  for (const [newKey, sources] of sourcesByTarget) {
    if (sources.length > 1) fail(`${path}/${container}/${pointerToken(newKey)}`, 'INVALID_VALUE');
  }
  return rewritten;
}

function transformTemplateBlock(
  value: Record<string, unknown>,
  path: string,
  context: TemplateLayoutContext,
  placements: Map<string, TemplatePlacement>,
  nextEntryId: () => string
): LayoutNode {
  exactKeys(value, ['id', 'type', 'apiId', 'entryId', 'bindings', 'templates'], path);
  if (typeof value.id !== 'string') fail(`${path}/id`, 'INVALID_TYPE');
  if (typeof value.apiId !== 'string' || !API_ID.test(value.apiId))
    fail(`${path}/apiId`, 'INVALID_VALUE');
  const definition = context.blockCatalog[value.apiId];
  if (definition === undefined) fail(`${path}/apiId`, 'BLOCK_NOT_FOUND');
  const declared = new Set(definition.fields.map((field) => field.fieldId));
  const renames = definition.renames ?? {};
  const bindings = normalizeBindings(
    resolveRenamedKeys(value.bindings, path, 'bindings', declared, renames),
    path,
    definition
  );
  const templates = normalizeTemplates(
    resolveRenamedKeys(value.templates, path, 'templates', declared, renames),
    path,
    definition,
    bindings
  );
  const entryId = value.entryId;
  if (entryId !== undefined && typeof entryId !== 'string') fail(`${path}/entryId`, 'INVALID_TYPE');
  const baseEntry =
    entryId === undefined
      ? undefined
      : context.blockEntries?.find((candidate) => candidate.id === entryId);
  if (entryId !== undefined && baseEntry === undefined) fail(`${path}/entryId`, 'BLOCK_NOT_FOUND');
  const schemaApiId = baseEntry?.schemaApiId;
  if (typeof schemaApiId === 'string' && registeredBlockApiId(schemaApiId) !== value.apiId) {
    fail(`${path}/entryId`, 'BLOCK_NOT_FOUND');
  }
  const data = baseEntry === undefined ? {} : cloneContentRecord(baseEntry.data);
  for (const field of definition.fields) {
    if (baseEntry === undefined && Object.hasOwn(field, 'default')) {
      data[field.fieldId] = cloneContent(field.default);
    }
  }
  for (const [targetPath, binding] of Object.entries(bindings)) {
    const bound = unwrapSelects(
      readBindingPath(context.entry.data, binding),
      value.apiId,
      targetPath
    );
    if (!writeTargetPath(data, targetPath, bound)) {
      fail(`${path}/bindings/${pointerToken(targetPath)}`, 'INVALID_VALUE');
    }
  }
  for (const [targetPath, template] of Object.entries(templates)) {
    const issuePath = `${path}/templates/${pointerToken(targetPath)}`;
    const rendered = renderTextTemplate(template, context.entry);
    if (!writeTargetPath(data, targetPath, rendered)) fail(issuePath, 'INVALID_VALUE');
  }
  placements.set(value.id, {
    apiId: value.apiId,
    ...(entryId === undefined ? {} : { entryId }),
    bindings,
    templates,
    entry:
      baseEntry === undefined
        ? { ...context.entry, schemaApiId: value.apiId, data }
        : { ...baseEntry, schemaApiId: value.apiId, data },
  });
  return { id: value.id, type: 'block', entryId: nextEntryId() };
}

function normalizeTemplates(
  value: unknown,
  path: string,
  definition: TemplateBlockDefinition,
  bindings: Readonly<Record<string, string>>
): Record<string, string> {
  if (value === undefined) return {};
  if (!isRecord(value)) fail(`${path}/templates`, 'INVALID_TYPE');
  const keys = Object.keys(value);
  if (keys.length > MAX_BINDINGS || keys.length + Object.keys(bindings).length > MAX_BINDINGS) {
    fail(`${path}/templates`, 'LIMIT_EXCEEDED');
  }
  const declared = new Set(definition.fields.map((field) => field.fieldId));
  const templates: Record<string, string> = {};
  for (const key of keys.sort()) {
    const template = value[key];
    const issuePath = `${path}/templates/${pointerToken(key)}`;
    if (!validTargetPath(key, declared) || Object.hasOwn(bindings, key))
      fail(issuePath, 'INVALID_VALUE');
    if (typeof template !== 'string') fail(issuePath, 'INVALID_TYPE');
    if (!validTextTemplate(template)) fail(issuePath, 'INVALID_VALUE');
    templates[key] = template;
  }
  return templates;
}

function validTextTemplate(value: string): boolean {
  if (value === '' || new TextEncoder().encode(value).byteLength > MAX_TEMPLATE_BYTES) return false;
  const tokens = [...value.matchAll(TEMPLATE_TOKEN)].length;
  if (tokens === 0 || tokens > MAX_TEMPLATE_TOKENS) return false;
  const remainder = value.replace(TEMPLATE_TOKEN, '');
  return !remainder.includes('{{') && !remainder.includes('}}');
}

function renderTextTemplate(value: string, entry: EntryDoc): string {
  return value.replace(TEMPLATE_TOKEN, (_token, binding: string) =>
    textOf(readBindingPath(entry.data, binding))
  );
}

/** A value as a variable in running text: a select by its label, and nothing for what has no text. */
function textOf(value: unknown): string {
  if (looksLikeSelectValue(value)) return value.label;
  return typeof value === 'string' || typeof value === 'number' ? String(value) : '';
}

/**
 * A select on the bound entry arrives as `{value, label}`: the client unwraps a block's own select
 * fields only (`isBlockFieldSelect`), and the entry's schema is not a block. So it is unwrapped here,
 * where the value enters a block field the manifest declares as a select, at any depth.
 */
function unwrapSelects(value: unknown, apiId: string, path: string): unknown {
  if (looksLikeSelectValue(value) && isBlockFieldSelect(apiId, path)) return selectValue(value);
  if (Array.isArray(value)) {
    return value.map((item, index) => unwrapSelects(item, apiId, `${path}.${index}`));
  }
  if (!isRecord(value)) return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, child]) => [
      key,
      unwrapSelects(child, apiId, `${path}.${key}`),
    ])
  );
}

function normalizeBindings(
  value: unknown,
  path: string,
  definition: TemplateBlockDefinition
): Record<string, string> {
  if (value === undefined) return {};
  if (!isRecord(value)) fail(`${path}/bindings`, 'INVALID_TYPE');
  const keys = Object.keys(value);
  if (keys.length > MAX_BINDINGS) {
    fail(`${path}/bindings`, 'LIMIT_EXCEEDED');
  }
  const declared = new Set(definition.fields.map((field) => field.fieldId));
  const bindings: Record<string, string> = {};
  for (const key of keys.sort()) {
    const binding = value[key];
    if (!validTargetPath(key, declared))
      fail(`${path}/bindings/${pointerToken(key)}`, 'INVALID_VALUE');
    if (typeof binding !== 'string' || !validBindingPath(binding)) {
      fail(
        `${path}/bindings/${pointerToken(key)}`,
        typeof binding === 'string' ? 'INVALID_VALUE' : 'INVALID_TYPE'
      );
    }
    bindings[key] = binding;
  }
  return bindings;
}

function restoreTemplateDocument(
  node: LayoutNode,
  placements: ReadonlyMap<string, TemplatePlacement>
): Extract<TemplateLayoutNode, { type: 'flex' | 'grid' }> {
  const restore = (current: LayoutNode): TemplateLayoutNode => {
    if (current.type === 'block') {
      const placement = placements.get(current.id);
      // A block with no placement came out of an expanded reusable component:
      // it is an ordinary block and stays one.
      if (placement === undefined) return current;
      return {
        id: current.id,
        type: 'template-block',
        apiId: placement.apiId,
        ...(placement.entryId === undefined ? {} : { entryId: placement.entryId }),
        ...(Object.keys(placement.bindings).length === 0 ? {} : { bindings: placement.bindings }),
        ...(Object.keys(placement.templates).length === 0
          ? {}
          : { templates: placement.templates }),
      };
    }
    return { ...current, children: current.children.map(restore) } as TemplateLayoutNode;
  };
  return restore(node) as Extract<TemplateLayoutNode, { type: 'flex' | 'grid' }>;
}

function renderTemplateNode(
  node: TemplateLayoutNode,
  placements: ReadonlyMap<string, TemplatePlacement>
): TemplateLayoutRenderNode {
  if (node.type === 'template-block') {
    const placement = placements.get(node.id);
    if (placement === undefined) fail('', 'INVALID_VALUE');
    return {
      ...node,
      entry: placement.entry,
      className: layoutNodeClass(node.id),
    } as TemplateLayoutRenderNode;
  }
  if (node.type === 'flex' || node.type === 'grid') {
    return {
      ...node,
      className: layoutNodeClass(node.id),
      children: node.children.map((child) => renderTemplateNode(child, placements)),
    } as TemplateLayoutRenderNode;
  }
  // A block of an expanded component. A placement itself never reaches here:
  // expansion replaced every one of them before the document was restored.
  return { ...node, className: layoutNodeClass(node.id) } as TemplateLayoutRenderNode;
}

function collectEntryIds(node: LayoutNode): string[] {
  if (node.type === 'block') return [node.entryId];
  return node.children.flatMap(collectEntryIds);
}

// Resolves a binding source path against the route entry's data. A segment is
// either a field name or a list index: `images.0.url` reads the first item of
// an `images` list, the same way the target side already writes into one.
// Nothing there is `undefined`, never an error: the public read leaves an empty
// optional field out of `data`, so a missing key is an ordinary entry whose
// author left the field empty. Core checks the path against the entry's schema
// when the template is saved.
function readBindingPath(root: Record<string, unknown>, path: string): unknown {
  let current: unknown = root;
  for (const segment of path.split('.')) {
    if (LIST_INDEX.test(segment)) {
      if (!Array.isArray(current)) return undefined;
      current = current[Number(segment)];
      continue;
    }
    if (!isRecord(current)) return undefined;
    if (!Object.hasOwn(current, segment) && isRecord(current.data)) current = current.data;
    if (!isRecord(current) || !Object.hasOwn(current, segment)) return undefined;
    current = current[segment];
  }
  return current;
}

function validBindingPath(path: string): boolean {
  return (
    path !== '' &&
    new TextEncoder().encode(path).byteLength <= 255 &&
    path.split('.').every((segment) => FIELD_ID.test(segment) || LIST_INDEX.test(segment))
  );
}

function validTargetPath(path: string, declaredRoots: ReadonlySet<string>): boolean {
  return TARGET_FIELD_PATH.test(path) && declaredRoots.has(path.split('.')[0]!);
}

function writeTargetPath(root: Record<string, unknown>, path: string, value: unknown): boolean {
  const segments = path.split('.');
  let current: unknown = root;
  for (let index = 0; index < segments.length - 1; index += 1) {
    const segment = segments[index]!;
    if (Array.isArray(current)) {
      const itemIndex = Number(segment);
      if (!Number.isSafeInteger(itemIndex) || itemIndex < 0 || itemIndex >= current.length)
        return false;
      current = current[itemIndex];
      continue;
    }
    if (!isRecord(current) || !Object.hasOwn(current, segment)) return false;
    current = current[segment];
  }
  const finalSegment = segments.at(-1)!;
  if (Array.isArray(current)) {
    const itemIndex = Number(finalSegment);
    if (!Number.isSafeInteger(itemIndex) || itemIndex < 0 || itemIndex >= current.length)
      return false;
    current[itemIndex] = value;
    return true;
  }
  if (!isRecord(current) || !FIELD_ID.test(finalSegment)) return false;
  // A bound value the entry does not have leaves the field unset, as an empty field is read.
  if (value === undefined) delete current[finalSegment];
  else current[finalSegment] = value;
  return true;
}

function exactKeys(value: Record<string, unknown>, allowed: readonly string[], path: string): void {
  for (const key of Object.keys(value)) {
    if (!allowed.includes(key)) fail(`${path}/${pointerToken(key)}`, 'UNKNOWN_KEY');
  }
}

// CMS content is JSON-shaped, but framework adapters can wrap its records and
// arrays in reactive proxies. Copy their values instead of structured-cloning
// the proxy (which throws), and keep nested overrides isolated from shared data.
function cloneContent(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(cloneContent);
  return isRecord(value) ? cloneContentRecord(value) : value;
}

function cloneContentRecord(value: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(value).map(([key, child]) => [key, cloneContent(child)])
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function pointerToken(value: string): string {
  return value.replaceAll('~', '~0').replaceAll('/', '~1');
}

function fail(
  path: string,
  code: 'INVALID_TYPE' | 'UNKNOWN_KEY' | 'INVALID_VALUE' | 'LIMIT_EXCEEDED' | 'BLOCK_NOT_FOUND'
): never {
  throw new LayoutValidationError({ path, code });
}
