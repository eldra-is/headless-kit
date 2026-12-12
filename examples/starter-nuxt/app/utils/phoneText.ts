import { isSupportedCountry, parsePhoneNumberFromString } from 'libphonenumber-js/min';

/** A saved number as a shopper reads it: national in the shop's country, else international. */
export function phoneText(value: string, shopCountry: string): string {
  const number = parsePhoneNumberFromString(
    value,
    isSupportedCountry(shopCountry) ? shopCountry : undefined
  );
  if (number === undefined) return value;
  return number.country === shopCountry ? number.formatNational() : number.formatInternational();
}
