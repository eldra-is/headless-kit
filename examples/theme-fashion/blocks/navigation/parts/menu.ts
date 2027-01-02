import type { SlotPicture } from '../../../app/components/UiImageSlot.vue';
import type { ThemeLink } from '../../../app/composables/useThemeLinks';

/** The colours an open menu can have: the accent colour, and the second and third of the theme settings. */
export const GROUNDS = ['accent', 'second', 'third'] as const;
export type Ground = (typeof GROUNDS)[number];
/** The one the merchant picked, or the next in turn. */
export const groundOf = (picked: unknown, index: number): Ground =>
  GROUNDS.find((ground) => ground === picked) ?? GROUNDS[index % GROUNDS.length]!;

/** One department, read: where it goes, what is under it, its two pictures, and the colour of its menu. */
export interface Department {
  link: ThemeLink;
  links: ThemeLink[];
  ground: Ground;
  pictures: Array<{ link: ThemeLink; picture?: SlotPicture }>;
}
/** With nothing under it a department is a link like any other. */
export const opensMenu = ({ links, pictures }: Pick<Department, 'links' | 'pictures'>): boolean =>
  links.length + pictures.length > 0;
