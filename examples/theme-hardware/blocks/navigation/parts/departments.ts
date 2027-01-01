import type { ThemeLink } from '../../../app/composables/useThemeLinks';

/** One department of the menu, read: where it goes, its picture, and what is under it. */
export interface MenuDepartment {
  link: ThemeLink;
  picture: string | undefined;
  pegboard: boolean;
  links: ThemeLink[];
}
