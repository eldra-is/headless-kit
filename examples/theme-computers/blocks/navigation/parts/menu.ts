import type { ThemeLink } from '../../../app/composables/useThemeLinks';

/** One category of the menu, read: where it goes, its picture, and what is under it. */
export interface MenuItem {
  link: ThemeLink;
  picture: string | undefined;
  /** What the first line under it says on a phone, where its name only opens it. */
  allLabel: string;
  links: ThemeLink[];
}
