import type { SearchResultItem } from '@eldrajs/ui';
import type { StorefrontSearchResponse } from './types';

const MOST_CATEGORIES = 3;

/** The categories a search found, as the panel's rows. */
export function categoryItems(
  response: StorefrontSearchResponse,
  path: (href: string) => string = (href) => href
): SearchResultItem[] {
  return (response.categories ?? []).slice(0, MOST_CATEGORIES).map((category) => ({
    id: `category-${category.href}`,
    title: category.title,
    href: path(category.href),
  }));
}
