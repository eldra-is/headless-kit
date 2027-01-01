import { imageUrl } from '@eldrajs/sdk';
import {
  buildNewsArticleLd,
  ldPlainText,
  selectValue,
  type StructuredDataEntry,
} from '@eldrajs/theme-core';

export interface ArticleLdParts {
  /** The data of the page's `article` block, its prices written out. */
  article: Record<string, unknown> | undefined;
  url: string;
  publishedAt?: unknown;
  updatedAt?: unknown;
  /** The site itself. */
  publisher: { name: string; url: string; logo: string | null };
  /** What a section is called on the page, when its field holds only a key. */
  sectionName?: (section: string) => string;
}

/**
 * A page's article as search engines read one, or nothing when the page has none. Themes name the
 * fields of their article as a paper or as a journal does; both are read.
 */
export function articleLd(parts: ArticleLdParts): StructuredDataEntry[] {
  const { article, publisher } = parts;
  const headline = text(article?.headline) || text(article?.title);
  if (article === undefined || headline === '') return [];
  const picture = article.image ?? article.coverImage;
  const url = text((picture as { url?: unknown } | null | undefined)?.url);
  const section = text(article.categoryLabel) || (selectValue(article.section) ?? '');
  return [
    {
      type: 'article',
      node: buildNewsArticleLd({
        url: parts.url,
        headline,
        description: text(article.standfirst) || text(article.dek),
        images: url === '' ? [] : [imageUrl(url, 'lg')],
        datePublished: text(article.publishedAt) || text(parts.publishedAt),
        dateModified: text(parts.updatedAt),
        authors: [{ name: text(article.authorName) }],
        section: section === '' ? null : (parts.sectionName?.(section) ?? section),
        publisher,
      }),
    },
  ];
}

const text = (value: unknown): string => (typeof value === 'string' ? ldPlainText(value) : '');
