import { stripStega } from '@eldrajs/theme-core/stega';

/** A telephone number as people write it, as a link a phone can call. */
export const phoneHref = (phone: string): string =>
  `tel:${stripStega(phone).replace(/[^\d+]/g, '')}`;

export const mailHref = (email: string): string => `mailto:${stripStega(email).trim()}`;
