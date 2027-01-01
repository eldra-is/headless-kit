import type { SlotPicture } from '../../../app/components/UiImageSlot.vue';
import type { ThemeLink } from '../../../app/composables/useThemeLinks';

/** One department, read: where it goes, what is under it, and its two pictures. */
export interface Department {
  link: ThemeLink;
  links: ThemeLink[];
  pictures: Array<{ link: ThemeLink; picture?: SlotPicture }>;
}
/** With nothing under it a department is a link like any other. */
export const opensMenu = ({ links, pictures }: Department): boolean =>
  links.length + pictures.length > 0;
