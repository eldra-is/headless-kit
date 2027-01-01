import {
  timesOf,
  WEEKDAYS,
  writtenHours,
  type SpecialDay,
  type WeekHours,
} from '../../../app/utils/openingHours';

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
export function shopsJsonLd(shops: readonly Shop[], special: readonly SpecialDay[]): string {
  const specialOpeningHoursSpecification = special.flatMap(({ date, hours }) => {
    // Closed is written as a day that opens and closes at midnight.
    const times =
      writtenHours(hours) === null ? { opens: '00:00', closes: '00:00' } : timesOf(hours);
    if (times === null) return [];
    return [
      { '@type': 'OpeningHoursSpecification', validFrom: date, validThrough: date, ...times },
    ];
  });
  const graph = shops.map(({ name, address, phone, mapLink, hours }) => {
    const openingHoursSpecification = WEEKDAYS.flatMap((day) => {
      const times = timesOf(hours[day]);
      if (times === null) return [];
      const dayOfWeek = `https://schema.org/${day[0]!.toUpperCase()}${day.slice(1)}`;
      return [{ '@type': 'OpeningHoursSpecification', dayOfWeek, ...times }];
    });
    return {
      '@type': 'HardwareStore',
      name,
      ...(address && { address: { '@type': 'PostalAddress', streetAddress: address } }),
      ...(phone && { telephone: phone }),
      ...(mapLink && { hasMap: mapLink }),
      ...(special.length > 0 && { specialOpeningHoursSpecification }),
      ...(openingHoursSpecification.length > 0 && { openingHoursSpecification }),
    };
  });
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(
    /</g,
    '\\u003c'
  );
}

export const telHref = (phone: string): string => `tel:${phone.replace(/[^\d+]/g, '')}`;
