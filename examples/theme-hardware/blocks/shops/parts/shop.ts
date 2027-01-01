import { timesOf, WEEKDAYS, type WeekHours } from '../../../app/utils/openingHours';

/** One shop as it is drawn, with what the merchant left out already filled in or empty. */
export interface Shop {
  name: string;
  address: string;
  phone: string;
  mapLink: string | null;
  picture: EldraMedia | null;
  hours: WeekHours;
}

/** The shops for search engines: each one a store with its address, its phone and its week. */
export function shopsJsonLd(shops: readonly Shop[]): string {
  const graph = shops.map(({ name, address, phone, mapLink, hours }) => ({
    '@type': 'HardwareStore',
    name,
    ...(address && { address: { '@type': 'PostalAddress', streetAddress: address } }),
    ...(phone && { telephone: phone }),
    ...(mapLink && { hasMap: mapLink }),
    openingHoursSpecification: WEEKDAYS.flatMap((day) => {
      const times = timesOf(hours[day]);
      if (times === null) return [];
      const dayOfWeek = `https://schema.org/${day[0]!.toUpperCase()}${day.slice(1)}`;
      return [{ '@type': 'OpeningHoursSpecification', dayOfWeek, ...times }];
    }),
  }));
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(
    /</g,
    '\\u003c'
  );
}

export const telHref = (phone: string): string => `tel:${phone.replace(/[^\d+]/g, '')}`;
