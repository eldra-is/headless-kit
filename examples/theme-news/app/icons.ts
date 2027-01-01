/**
 * The Tabler icons this theme uses itself, inlined into the bundle at build time.
 *
 * An icon is a *name* in a CMS field (`feature-grid`'s per-item `icon`, `footer`'s social links), and
 * Studio offers an editor all of Tabler's. A name that is a key here is drawn at once, with no
 * request; any other is drawn by `@eldrajs/ui`'s `TablerIcon` (`EldraIcon.vue`, `iconComponent.ts`).
 *
 * **To bundle an icon:** add one `?raw` import and one entry below, using the Tabler outline icon's
 * own name (https://tabler.io/icons). `test/themeIcons.spec.ts` fails if a name the theme uses
 * itself is missing.
 *
 * The import specifier goes through `@tabler/icons`'s own export map (`"./*": ["./icons/*"]`),
 * which is why it reads `@tabler/icons/outline/<name>.svg` rather than a path into the package.
 */

import alertCircleIcon from '@tabler/icons/outline/alert-circle.svg?raw';
import articleIcon from '@tabler/icons/outline/article.svg?raw';
import checkIcon from '@tabler/icons/outline/check.svg?raw';
import infoCircleIcon from '@tabler/icons/outline/info-circle.svg?raw';
import layoutBottombarIcon from '@tabler/icons/outline/layout-bottombar.svg?raw';
import layoutNavbarIcon from '@tabler/icons/outline/layout-navbar.svg?raw';
import linkIcon from '@tabler/icons/outline/link.svg?raw';
import listDetailsIcon from '@tabler/icons/outline/list-details.svg?raw';
import mailIcon from '@tabler/icons/outline/mail.svg?raw';
import menuIcon from '@tabler/icons/outline/menu.svg?raw';
import messageReportIcon from '@tabler/icons/outline/message-report.svg?raw';
import newsIcon from '@tabler/icons/outline/news.svg?raw';
import photoIcon from '@tabler/icons/outline/photo.svg?raw';
import quoteIcon from '@tabler/icons/outline/quote.svg?raw';
import searchIcon from '@tabler/icons/outline/search.svg?raw';
import textCaptionIcon from '@tabler/icons/outline/text-caption.svg?raw';
import usersIcon from '@tabler/icons/outline/users.svg?raw';
import xIcon from '@tabler/icons/outline/x.svg?raw';

/**
 * The two edits every icon needs before it can be styled by the surrounding text: drop the file's
 * fixed 24×24 so `@eldrajs/ui`'s `Icon` sizes it, and let the stroke inherit `color`.
 */
function toInlineSvg(svg: string): string {
  return svg
    .replace(/\s(width|height)="24"/g, '')
    .replace(/stroke="[^"]*"/, 'stroke="currentColor"')
    .trim();
}

const RAW = {
  'alert-circle': alertCircleIcon,
  article: articleIcon,
  check: checkIcon,
  'info-circle': infoCircleIcon,
  'layout-bottombar': layoutBottombarIcon,
  'layout-navbar': layoutNavbarIcon,
  link: linkIcon,
  'list-details': listDetailsIcon,
  mail: mailIcon,
  menu: menuIcon,
  'message-report': messageReportIcon,
  news: newsIcon,
  photo: photoIcon,
  quote: quoteIcon,
  search: searchIcon,
  'text-caption': textCaptionIcon,
  users: usersIcon,
  x: xIcon,
};

/** Every icon name the theme ships. Type a field, a constant or a lookup with it and an icon the
 *  theme does not bundle becomes a type error rather than a blank space. */
export type ThemeIconName = keyof typeof RAW;

/** Icon name → inline SVG markup. Unknown names are absent, and render nothing. */
export const THEME_ICONS = Object.fromEntries(
  Object.entries(RAW).map(([name, svg]) => [name, toInlineSvg(svg)])
) as Record<ThemeIconName, string>;
