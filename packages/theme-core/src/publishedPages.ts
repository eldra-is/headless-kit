import type { EntryDoc } from './clientTypes';
import { resolvePagePath } from './pagePath';
import { selectValue } from './selectValue';
import { stripStega } from './stega';
import { blockApiIdOf } from './themeId';

/**
 * Lists made from the site's own published pages: "every page that holds an `article` block, newest
 * first", with that block's fields. The selection is here, pure, so the built site, Storybook and the
 * tests list pages by the same rules; who reads the pages is the wrapper's job.
 */
export interface PublishedPagesQuery {
  /** The `apiId` of the block a page must hold. A page is listed once, by its first such block. */
  block: string;
  /** Only pages whose block has this value in each field; of a list, any one of them. */
  where?: Readonly<Record<string, string | readonly string[]>>;
  /** Without the pages whose block has one of these values in any of these fields. */
  whereNot?: Readonly<Record<string, string | readonly string[]>>;
  /** Only pages whose block has a picture in this field. */
  withPicture?: string;
  /** A number field of the block the merchant orders by, lowest first: pages without a number come
   *  after those with one, newest first. */
  orderBy?: string;
  /** The block's own date field, which wins over when the page was published. `publishedAt`. */
  dateField?: string;
  /** Only these fields of the block. Without it every field but the rich-text ones, which are long. */
  fields?: readonly string[];
  limit?: number;
  offset?: number;
  /** Leaves out the page the list stands on. */
  excludeCurrent?: boolean;
}

export interface PublishedPage<T = Record<string, unknown>> {
  id: string;
  /** The page's path, without a language prefix. */
  path: string;
  title: string;
  /** The block's own date, else when the page was published. ISO 8601, or `null` for neither. */
  publishedAt: string | null;
  /** The block's fields, as `fields` asked for them. */
  data: T;
}

export interface PublishedPagesAnswer<T = Record<string, unknown>> {
  items: PublishedPage<T>[];
  /** How many pages match, before `limit` and `offset`. */
  total: number;
}

export const DEFAULT_PAGE_DATE_FIELD = 'publishedAt';

/** The pages of `entries` a query lists. `allPages` is every page of the site, for the paths. */
export function selectPublishedPages(
  entries: readonly EntryDoc[],
  query: PublishedPagesQuery,
  context: { allPages?: readonly EntryDoc[]; themeId?: string | null; currentPath?: string } = {}
): PublishedPagesAnswer {
  const allPages = [...(context.allPages ?? entries)];
  const matching: PublishedPage[] = [];
  const ranks = new Map<PublishedPage, number>();
  for (const entry of entries) {
    if (!isForEveryone(entry.data.audience)) continue;
    const block = blockOf(entry, query.block, context.themeId ?? null);
    if (block === null || !matches(block, query.where)) continue;
    if (isLeftOut(block, query.whereNot)) continue;
    if (query.withPicture !== undefined && !hasPicture(block[query.withPicture])) continue;
    const path = resolvePagePath(entry, allPages);
    if (query.excludeCurrent === true && path === context.currentPath) continue;
    const listed: PublishedPage = {
      id: entry.id,
      path,
      title: text(entry.data.title),
      publishedAt:
        isoDate(block[query.dateField ?? DEFAULT_PAGE_DATE_FIELD]) ?? isoDate(entry.publishedAt),
      data: pick(block, query.fields),
    };
    matching.push(listed);
    const rank = query.orderBy === undefined ? null : numberOf(block[query.orderBy]);
    if (rank !== null) ranks.set(listed, rank);
  }
  const rankOf = (page: PublishedPage): number => ranks.get(page) ?? Infinity;
  matching.sort((a, b) => (rankOf(a) === rankOf(b) ? newestFirst(a, b) : rankOf(a) - rankOf(b)));
  const offset = Math.max(0, query.offset ?? 0);
  return {
    items: matching.slice(offset, query.limit === undefined ? undefined : offset + query.limit),
    total: matching.length,
  };
}

/** A page only some visitors may see is never listed: its title and picture would tell of it. */
function isForEveryone(audience: unknown): boolean {
  if (audience === undefined || audience === null) return true;
  return isRecord(audience) && audience.audience === 'EVERYONE';
}

function blockOf(
  entry: EntryDoc,
  apiId: string,
  themeId: string | null
): Record<string, unknown> | null {
  const { blocks } = entry.data;
  if (!Array.isArray(blocks)) return null;
  for (const block of blocks) {
    if (!isRecord(block) || typeof block.schemaApiId !== 'string' || !isRecord(block.data))
      continue;
    if (blockApiIdOf(block.schemaApiId, themeId) === apiId) return block.data;
  }
  return null;
}

type Values = PublishedPagesQuery['where'];

function isOneOf(value: unknown, wanted: string | readonly string[]): boolean {
  const plain = selectValue(value);
  return plain !== null && (typeof wanted === 'string' ? [wanted] : wanted).includes(plain);
}

const matches = (block: Record<string, unknown>, where: Values): boolean =>
  Object.entries(where ?? {}).every(([fieldId, wanted]) => isOneOf(block[fieldId], wanted));

const isLeftOut = (block: Record<string, unknown>, whereNot: Values): boolean =>
  Object.entries(whereNot ?? {}).some(([fieldId, unwanted]) => isOneOf(block[fieldId], unwanted));

/** A media value, or a list with one in it, that there is a picture to draw of. */
function hasPicture(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(hasPicture);
  return isRecord(value) && (text(value.url) !== '' || text(value.src) !== '');
}

function numberOf(value: unknown): number | null {
  const plain = typeof value === 'number' ? value : text(value) === '' ? NaN : Number(text(value));
  return Number.isFinite(plain) ? plain : null;
}

function pick(
  block: Record<string, unknown>,
  fields: readonly string[] | undefined
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(block).filter(([fieldId, value]) =>
      fields === undefined ? !isRichText(value) : fields.includes(fieldId)
    )
  );
}

function newestFirst(a: PublishedPage, b: PublishedPage): number {
  if (a.publishedAt !== b.publishedAt) {
    if (a.publishedAt === null) return 1;
    if (b.publishedAt === null) return -1;
    const difference = Date.parse(b.publishedAt) - Date.parse(a.publishedAt);
    if (difference !== 0) return difference;
  }
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

function isoDate(value: unknown): string | null {
  const plain = text(value);
  return plain === '' || Number.isNaN(Date.parse(plain)) ? null : plain;
}

const text = (value: unknown): string =>
  typeof value === 'string' ? stripStega(value).trim() : '';

const isRichText = (value: unknown): boolean => isRecord(value) && value.type === 'doc';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
