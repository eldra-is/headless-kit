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
import bedIcon from '@tabler/icons/outline/bed.svg?raw';
import circleCheckIcon from '@tabler/icons/outline/circle-check.svg?raw';
import clockIcon from '@tabler/icons/outline/clock.svg?raw';
import columns3Icon from '@tabler/icons/outline/columns-3.svg?raw';
import headingIcon from '@tabler/icons/outline/heading.svg?raw';
import layoutBottombarIcon from '@tabler/icons/outline/layout-bottombar.svg?raw';
import layoutGridIcon from '@tabler/icons/outline/layout-grid.svg?raw';
import layoutNavbarIcon from '@tabler/icons/outline/layout-navbar.svg?raw';
import layoutSidebarRightIcon from '@tabler/icons/outline/layout-sidebar-right.svg?raw';
import listCheckIcon from '@tabler/icons/outline/list-check.svg?raw';
import mailIcon from '@tabler/icons/outline/mail.svg?raw';
import map2Icon from '@tabler/icons/outline/map-2.svg?raw';
import mapPinIcon from '@tabler/icons/outline/map-pin.svg?raw';
import messageQuestionIcon from '@tabler/icons/outline/message-question.svg?raw';
import notesIcon from '@tabler/icons/outline/notes.svg?raw';
import photoIcon from '@tabler/icons/outline/photo.svg?raw';
import routeIcon from '@tabler/icons/outline/route.svg?raw';
import textCaptionIcon from '@tabler/icons/outline/text-caption.svg?raw';
import toolsKitchen2Icon from '@tabler/icons/outline/tools-kitchen-2.svg?raw';
import windowIcon from '@tabler/icons/outline/window.svg?raw';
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
  bed: bedIcon,
  'circle-check': circleCheckIcon,
  clock: clockIcon,
  'columns-3': columns3Icon,
  heading: headingIcon,
  'layout-bottombar': layoutBottombarIcon,
  'layout-grid': layoutGridIcon,
  'layout-navbar': layoutNavbarIcon,
  'layout-sidebar-right': layoutSidebarRightIcon,
  'list-check': listCheckIcon,
  mail: mailIcon,
  'map-2': map2Icon,
  'map-pin': mapPinIcon,
  'message-question': messageQuestionIcon,
  notes: notesIcon,
  photo: photoIcon,
  route: routeIcon,
  'text-caption': textCaptionIcon,
  'tools-kitchen-2': toolsKitchen2Icon,
  window: windowIcon,
  x: xIcon,
};

/** Every icon name the theme ships. Type a field, a constant or a lookup with it and an icon the
 *  theme does not bundle becomes a type error rather than a blank space. */
export type ThemeIconName = keyof typeof RAW;

/** Icon name → inline SVG markup. Unknown names are absent, and render nothing. */
export const THEME_ICONS = Object.fromEntries(
  Object.entries(RAW).map(([name, svg]) => [name, toInlineSvg(svg)])
) as Record<ThemeIconName, string>;
