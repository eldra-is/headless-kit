import {
  computed,
  getCurrentScope,
  onScopeDispose,
  ref,
  toValue,
  watch,
  type ComputedRef,
  type MaybeRefOrGetter,
  type Ref,
} from 'vue';
import {
  addressSuggestionsOffered,
  addressSuggestionsReady,
  postcodeLookupReady,
  type EldraAddressLookup,
  type EldraAddressSuggestion,
} from '@eldrajs/sdk';
import type { AutocompleteSuggestion } from '../autocomplete/types';

export interface UseAddressAutofillOptions {
  /** The two reads (`createAddressLookup` from `@eldrajs/sdk`). Without one nothing is filled in. */
  lookup: MaybeRefOrGetter<EldraAddressLookup | null | undefined>;
  /** ISO 3166-1 alpha-2. */
  country: () => string | undefined;
  street: () => string | undefined;
  postcode: () => string | undefined;
  city: () => string | undefined;
  setPostcode: (value: string) => void;
  setCity: (value: string) => void;
  /** How long typing has to pause before the street is searched. Defaults to 150ms. */
  typingPauseMs?: number;
}

export interface UseAddressAutofillReturn {
  /** Whether the street offers addresses in this country: draw an `Autocomplete`, else an `Input`. */
  offered: ComputedRef<boolean>;
  /** The rows for the street's `Autocomplete`, the town and postcode as each row's description. */
  suggestions: ComputedRef<AutocompleteSuggestion[]>;
  /** A search for the text in the street field is in progress (`Autocomplete`'s `loading`). */
  searching: Ref<boolean>;
  /** The street's `select`: the row's postcode goes in its field, and the town follows. */
  pick: (suggestion: AutocompleteSuggestion) => void;
  /** The street's `focus`. */
  enterStreet: () => void;
  /** The street's `blur`. */
  leaveStreet: () => void;
}

/** The second line of a suggestion: "201 Kópavogur", either part alone, or nothing. */
export const suggestionPlace = ({ postcode, city }: EldraAddressSuggestion): string | undefined =>
  [postcode, city].filter(Boolean).join(' ') || undefined;

const sameText = (a: string, b: string): boolean =>
  a.trim().localeCompare(b.trim(), undefined, { sensitivity: 'base' }) === 0;

/**
 * Address autofill on any form: the street offers the addresses the typed text could be, a picked
 * (or fully typed) address fills in its postcode, and a whole postcode fills in its town. A help,
 * never a gate: whatever is typed stays, nothing has to be picked, and nothing is ever written over
 * what the person typed themselves.
 *
 * The fields are the caller's (`AddressFields` is drawn from this; a `vee-validate` form passes its
 * field values and setters), so the same rules hold wherever an address is typed.
 */
export function useAddressAutofill(options: UseAddressAutofillOptions): UseAddressAutofillReturn {
  const { country, street, postcode, city, setPostcode, setCity } = options;
  const typingPause = options.typingPauseMs ?? 150;
  const lookup = (): EldraAddressLookup | null | undefined => toValue(options.lookup);

  // The town is filled in only while the field is empty or still holds what was filled in, and
  // never with the answer for a postcode that has since changed.
  let filledCity = '';
  watch([postcode, country], async ([code, destination]) => {
    const reads = lookup();
    if (!reads || !destination || !postcodeLookupReady(destination, code)) return;
    const place = await reads.lookupPostcode(destination, (code ?? '').trim());
    if (!place || postcode() !== code || country() !== destination) return;
    const current = (city() ?? '').trim();
    if (current && current !== filledCity) return;
    filledCity = place.city;
    if (current !== place.city) setCity(place.city);
  });

  const offered = computed(() => !!lookup() && addressSuggestionsOffered(country()));
  const found = ref<EldraAddressSuggestion[]>([]);
  const searching = ref(false);
  let timer: ReturnType<typeof setTimeout> | undefined;
  // The text the list on show answers, so a text already searched is not searched again.
  let searchedFor: string | null = null;
  const streetFocused = ref(false);

  let filledPostcode = '';
  const fillPostcode = (code: string): void => {
    filledPostcode = code;
    if (code !== (postcode() ?? '').trim()) setPostcode(code);
  };

  // A whole address typed out is the same as one picked: when exactly one suggestion says what the
  // field says, its postcode is filled in. While the field has focus only when it is the only one,
  // since "Laugavegur 1" may be on its way to "Laugavegur 17"; once the field is left, whatever else
  // was offered.
  const settle = (): void => {
    if (searching.value) return;
    const exact = found.value.filter(
      (offer) => offer.postcode && sameText(offer.street, street() ?? '')
    );
    if (exact.length !== 1 || (streetFocused.value && found.value.length > 1)) return;
    const current = (postcode() ?? '').trim();
    if (current && current !== filledPostcode) return;
    fillPostcode(exact[0]!.postcode as string);
  };

  const search = (): void => {
    const [text, destination, reads] = [street(), country(), lookup()];
    clearTimeout(timer);
    searchedFor = null;
    if (!reads || !offered.value || !addressSuggestionsReady(destination, text)) {
      found.value = [];
      searching.value = false;
      return;
    }
    searching.value = true;
    timer = setTimeout(async () => {
      const answer = await reads.suggestAddresses(destination as string, text ?? '');
      // An answer for a text the person has since changed is dropped.
      if (street() !== text || country() !== destination) return;
      found.value = answer;
      searching.value = false;
      searchedFor = `${destination}/${text}`;
      settle();
    }, typingPause);
  };
  watch([street, country, offered], search);
  if (getCurrentScope()) onScopeDispose(() => clearTimeout(timer));

  const suggestions = computed<AutocompleteSuggestion[]>(() =>
    found.value.map((offer) => ({
      value: `${offer.street}|${offer.postcode ?? ''}|${offer.city ?? ''}`,
      label: offer.street,
      ...(suggestionPlace(offer) ? { description: suggestionPlace(offer) } : {}),
    }))
  );

  return {
    offered,
    suggestions,
    searching,
    pick: ({ value }) => {
      // A street that crosses postcodes has none until a house is picked.
      const code = value.split('|')[1];
      if (code) fillPostcode(code);
    },
    // A street that was in the field before anything was typed (a saved address, a draft kept
    // across a reload) has not been searched yet: entering the field asks, so the list is there
    // without a keystroke.
    enterStreet: () => {
      streetFocused.value = true;
      if (!searching.value && searchedFor !== `${country()}/${street()}`) search();
    },
    leaveStreet: () => {
      streetFocused.value = false;
      settle();
    },
  };
}
