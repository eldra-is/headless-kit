import { isInternalHref, safeHref } from '../utils/links';

/** What the platform's search answers, as far as it is read here. */
export interface PlatformSearch {
  results: Array<{ title: string; targetUrl?: string }> | null;
}

/** The pages of this site among what the platform found. */
export const olderPages = ({ results }: PlatformSearch): Array<{ title: string; path: string }> =>
  (results ?? []).flatMap(({ title, targetUrl }) => {
    const path = safeHref(targetUrl);
    // `/cms/` is where an entry is edited, never a page of the site.
    return path !== null && isInternalHref(path) && !path.startsWith('/cms/')
      ? [{ title, path }]
      : [];
  });
