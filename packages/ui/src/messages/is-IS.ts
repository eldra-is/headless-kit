import type { UiMessages } from './en-US';
import { formatConjunctionList } from '../utils/listFormat';

/**
 * Icelandic takes the singular for any count ending in 1 except 11: "1 stafur", "21 stafur", but
 * "11 stafir". English is simpler — only exactly 1 is singular — so the two catalogues do not
 * share this helper.
 */
function singular(n: number): boolean {
  return n % 10 === 1 && n % 100 !== 11;
}

/** `en-US.ts`'s `reviewsWord`, shared between `rating` and `reviewCount` for the same reason. */
function reviewsWord(n: number): string {
  return singular(n) ? 'umsögn' : 'umsagnir';
}

/**
 * "vara" / "vörur" — the word the Filter panel's counts are spoken with, shared by the two
 * messages that name a value and the drawer's own apply button, so the three cannot drift onto
 * different declensions of one noun.
 */
function productsWord(n: number): string {
  return singular(n) ? 'vara' : 'vörur';
}

/**
 * The Icelandic message set, shipped as its own entry point
 * (`@eldrajs/ui/messages/is-IS`) so an English-only store never bundles it.
 *
 * ```ts
 * import { isIS } from '@eldrajs/ui/messages/is-IS';
 * app.provide(MESSAGES_KEY, isIS);
 * ```
 *
 * Typed as `UiMessages`, so a key added to `en-US.ts` is a compile error here
 * until it is translated; `parity.spec.ts` also checks arity and that no
 * string is left in English.
 */
export const isIS: UiMessages = {
  clear: 'Hreinsa',
  close: 'Loka',
  closeDrawer: (name: string) => `Loka ${name}`,
  closeSearch: 'Loka leit',
  cancel: 'Hætta við',
  clearSearch: 'Hreinsa leit',
  dismissNotification: 'Loka tilkynningu',
  notifications: 'Tilkynningar',
  loading: 'Hleður…',
  optional: 'valfrjálst',
  required: 'Nauðsynlegt',
  search: 'Leita',
  selectPlaceholder: 'Velja',
  multiSelectPlaceholder: 'Allt',
  noResults: 'Engar niðurstöður',
  noMatchesFor: (query: string) => `Engar niðurstöður fyrir „${query}“`,
  createOption: (query: string) => `Búa til „${query}“`,
  noResultsFor: (query: string) => `Engar niðurstöður fyrir „${query}“`,
  moreSelected: (n: number) => `+${n}`,
  removeTag: (label: string) => `Fjarlægja ${label}`,
  selected: 'Valið',
  selectedCount: (n: number) => `${n} valin`,
  noneSelected: 'Ekkert valið',
  done: 'Lokið',
  selectAll: 'Velja allt',
  decrease: 'Minnka',
  increase: 'Auka',
  quantity: 'Magn',
  quantityUpdated: (n: number) => `Magn: ${n}`,
  minimum: 'Lágmark',
  maximum: 'Hámark',
  minimumOf: (name: string) => `Lágmark ${name}`,
  maximumOf: (name: string) => `Hámark ${name}`,
  to: 'til',
  opensInNewTab: '(opnast í nýjum flipa)',
  counter: (n: number, max: number) => `${n} af ${max}`,
  previous: 'Fyrri',
  next: 'Næsta',
  pause: 'Hlé',
  play: 'Spila',
  slideOf: (position: number, total: number) => `${position} af ${total}`,
  goToSlide: (n: number) => `Fara á ${n}`,
  slides: 'Atriði',
  slideInstructions:
    'Notaðu vinstri og hægri örvatakkana til að fletta. Ýttu á Tab til að fara inn í það sem er sýnt.',
  closeLightbox: 'Loka myndaskoðara',
  previousImage: 'Fyrri mynd',
  nextImage: 'Næsta mynd',
  imageOf: (position: number, total: number) => `${position} af ${total}`,
  goToImage: (n: number) => `Fara á mynd ${n}`,
  lightboxImages: 'Myndir',
  lightboxZoomIn: 'Stækka mynd',
  lightboxZoomOut: 'Minnka mynd',
  charactersLeft: (n: number) => `${n} ${singular(n) ? 'stafur' : 'stafir'} eftir`,
  overLimit: (n: number) => `Yfir hámarkinu um ${n}`,
  soldOut: 'Uppselt',
  newBadge: 'Nýtt',
  quickAddLabel: 'Setja í körfu',
  // Word order differs from the English "Quick add {title}" — the product name sits in the
  // middle of the Icelandic sentence, not appended at the end. See `en-US.ts`'s own comment on
  // `quickAdd` for why the whole sentence is one catalogue entry rather than a label plus a
  // glued-on suffix.
  quickAdd: (title: string) => `Setja ${title} í körfu`,
  notSoldInCurrency: (currency: string) => `Ekki til sölu í ${currency}`,
  loadingProduct: 'Hleður…',
  swatchesAvailable: (n: number) => `Til í ${n} ${singular(n) ? 'lit' : 'litum'}`,
  noImage: 'Engin mynd',
  currencyPickerLabel: 'Gjaldmiðill',
  noImageAvailable: 'Engin mynd í boði',
  stockistSite: ' (síða söluaðila)',
  stockIn: 'Til á lager, sent út á 1–2 dögum',
  stockLow: (n: number | null) =>
    n === null ? 'Lítið til' : `Lítið til: aðeins ${n} ${singular(n) ? 'eintak' : 'eintök'} eftir`,
  stockPreorder: (date?: string) =>
    date === undefined || date === '' ? 'Forpöntun' : `Forpöntun, send út ${date}`,
  salePrice: 'Tilboðsverð',
  regularPrice: 'Fullt verð',
  from: 'Frá',
  yourPrice: 'Þitt verð',
  listPrice: 'Listaverð',
  belowListPrice: (percent: number) => `${percent}% undir listaverði`,
  perUnit: (per: string) => `/ ${per}`,
  updatingPrice: 'Verð uppfærist…',
  updatingStock: 'Lagerstaða uppfærist…',
  // Icelandic decimals use a comma, not a period — `Rating` has no `locale` prop to format
  // through `Intl`, so the swap happens here rather than pulling in a formatter for one digit.
  rating: (value: number, count: number) =>
    `Einkunn ${value.toFixed(1).replace('.', ',')} af 5, ${count} ${reviewsWord(count)}`,
  ratedOutOf: (value: number) => `einkunn ${value.toFixed(1).replace('.', ',')} af 5`,
  noReviews: 'Engar umsagnir enn',
  reviewCount: (n: number) => `${n} ${reviewsWord(n)}`,
  searchTheShop: 'Leitaðu í búðinni',
  searchSuggestions: 'Leitartillögur',
  searchProducts: 'Vörur',
  searchCollections: 'Vöruflokkar',
  searchJournal: 'Greinar og hjálp',
  searchAdvice: 'Athugaðu stafsetninguna eða prófaðu eitt af þessu.',
  recentSearches: 'Nýlegar leitir',
  popularSearches: 'Vinsælar leitir',
  clearRecent: 'Hreinsa nýlegar leitir',
  resultsCount: (n: number, query?: string) => {
    const count = `${n} ${singular(n) ? 'niðurstaða' : 'niðurstöður'}`;
    return query === undefined || query === '' ? count : `${count} fyrir „${query}“`;
  },
  viewAllResults: (n: number, query?: string) => {
    const count = singular(n) ? `Sjá ${n} niðurstöðu` : `Sjá allar ${n} niðurstöður`;
    return query === undefined || query === '' ? count : `${count} fyrir „${query}“`;
  },
  searchLoading: 'Leitar…',
  shortcutHint: 'Ýttu á / til að leita',
  searchMoveHint: 'til að fara á milli',
  searchOpenHint: 'til að opna',
  searchEscHint: 'til að hreinsa eða loka',
  error: 'Villa',
  tryAgain: 'Reyna aftur',
  formErrors: (n: number) =>
    singular(n) ? `Það er ${n} villa í þessu eyðublaði` : `Það eru ${n} villur í þessu eyðublaði`,
  // "N til viðbótar" ("N in addition") reads naturally at any count, so — unlike `stockLow` or
  // `charactersLeft` above — this needs no singular/plural branch of its own.
  avatarGroup: (label: string, names: string[], more: number) => {
    const items = more > 0 ? [...names, `${more} til viðbótar`] : names;
    return `${label}: ${formatConjunctionList(items, 'is-IS')}`;
  },
  learnMore: 'Skoða nánar',
  // "Leiðarslóð" (route/way trail) reads naturally as the landmark name for a breadcrumb trail —
  // there is no single settled Icelandic UI term for "breadcrumb" the way there is for, say,
  // "close" or "search".
  breadcrumbLabel: 'Leiðarslóð',
  // "þrep" (a rung/step) does not change form between one and many, so — unlike `formErrors` or
  // `resultsCount` above — this needs no singular/plural branch of its own.
  showMoreLevels: (n: number) => `Sýna ${n} þrep í viðbót`,
  navMenuLabel: 'Aðalvalmynd',
  navMenuOpen: 'Valmynd',
  navMenuDrawer: 'Valmynd',
  // A colon rather than a preposition, so the label never has to be declined.
  navMenuOverview: (label: string) => `${label}: yfirlit`,
  pagination: 'Síðuskipting',
  previousPage: 'Fyrri síða',
  nextPage: 'Næsta síða',
  pageN: (n: number, current = false) => (current ? `Síða ${n}, núverandi síða` : `Síða ${n}`),
  pageOfTotal: (page: number, total: number) => `Síða ${page} af ${total}`,
  showingOf: (shown: number, total: number, noun: string) => `${shown} af ${total} ${noun}`,
  loadMore: 'Hlaða meira',

  filterPanelTitle: 'Síur',
  filterPanelLabel: 'Vörusíur',
  filterPanelClearAll: 'Hreinsa allt',
  filterPanelApplied: 'Valdar síur',
  filterPanelRemoveFilter: (facet: string, value: string) => `Fjarlægja síu ${facet}: ${value}`,
  // "gildi" is neuter and does not change form between one and many, so the number alone carries
  // the count here — no singular branch, the same reason `showMoreLevels` above has none.
  filterPanelShowAll: (n: number) => `Sýna öll ${n} gildi`,
  filterPanelShowFewer: 'Sýna færri',
  // The facet's label is a name in the nominative ("Söfn", "Litur"), and "í" takes the dative
  // ("í söfnum"), which no code can derive. So the label stands in apposition to "síunni" (already
  // dative) in the field's name, and the placeholder names no facet: the chip above it does.
  filterPanelSearchLabel: (facet: string) => `Leita að gildi í síunni ${facet}`,
  filterPanelSearchPlaceholder: (_facet: string) => 'Leita að gildi',
  filterPanelValueName: (label: string, count: number) =>
    `${label}, ${count} ${productsWord(count)}`,
  filterPanelSizeName: (system: string, label: string, count: number) =>
    `${system} ${label}, ${count} ${productsWord(count)}`,
  filterPanelNoneAvailable: ', ekkert til',
  filterPanelImpliedBy: (parent: string) => `fylgir ${parent}`,
  filterPanelUnder: (parent: string) => `Undir ${parent}`,
  filterPanelSizeGuide: 'Stærðartafla',
  filterPanelMin: 'Lágm.',
  filterPanelMax: 'Hám.',
  filterPanelOrMore: ' eða meira',
  filterPanelShowResults: (n: number) => `Sýna ${n} ${productsWord(n)}`,
  filterPanelShowProducts: 'Sýna vörur',

  formSubmit: 'Senda',
  formSubmitting: 'Sendir…',
  formLoading: 'Hleður…',
  formLoadFailed: 'Ekki er hægt að sýna þetta eyðublað núna.',
  formRequired: 'Þennan reit þarf að fylla út.',
  formRequiredCheckbox: 'Hakaðu í reitinn til að halda áfram.',
  formInvalidEmail: 'Sláðu inn gilt netfang.',
  formInvalidNumber: 'Sláðu inn tölu, til dæmis 12 eða 3,5.',
  formInvalidUrl: 'Sláðu inn fullt veffang sem byrjar á http:// eða https://.',
  formInvalidOption: 'Veldu einn af valkostunum.',
  formInvalidFormat: 'Þetta er ekki á réttu formi.',
  formTooShort: (min: number) =>
    `Þetta er of stutt (að minnsta kosti ${min} ${singular(min) ? 'stafur' : 'stafir'}).`,
  formTooLong: (max: number) =>
    `Þetta er of langt (í mesta lagi ${max} ${singular(max) ? 'stafur' : 'stafir'}).`,
  formDateTooEarly: (date: string) => `Veldu ${date} eða seinni dag.`,
  formDateBefore: (field: string) => `Veldu sama dag og í reitnum „${field}“ eða seinni dag.`,
  formRefused: 'Athugaðu svörin og reyndu aftur.',
  formRateLimited: 'Of margar tilraunir. Bíddu í eina mínútu og reyndu aftur.',
  formTooLarge: 'Þetta er meira en eyðublaðið tekur við. Styttu svörin og reyndu aftur.',
  formUnavailable: 'Ekki tókst að senda eyðublaðið núna. Reyndu aftur eftir smá stund.',
  formSpamCheckRequired: 'Staðfestu að þú sért ekki vélmenni og reyndu aftur.',
  formSpamCheckFailed:
    'Ekki tókst að hlaða öryggisathuguninni. Endurnýjaðu síðuna og reyndu aftur.',
  formSuccessTitle: 'Takk fyrir',
  formPendingTitle: 'Kíktu í pósthólfið',
  formPendingMessage: 'Við sendum þér tölvupóst. Smelltu á hlekkinn í honum til að staðfesta.',
  stepCompleted: 'lokið',
  stepNotStarted: 'ekki hafið',
  suggestions: 'Tillögur',
  phoneCountry: (name: string, code: string) => `Land: ${name}, ${code}`,
  phoneCountryList: 'Land',
  phoneSearch: 'Leita að landi eða landsnúmeri',
  phoneSuggested: 'Tillögur',
  phoneAllCountries: 'Öll lönd',
  phoneNoMatch: (query: string) => `Ekkert land passar við „${query}“.`,
  // The name follows a colon so it stays in the nominative, the only case `Intl` gives.
  phoneInvalid: (country: string) => `Símanúmerið er ekki gilt í landinu sem er valið: ${country}.`,
  phoneInvalidNumber: 'Sláðu inn gilt símanúmer.',
  addressCountry: 'Land',
  addressStreet: 'Heimilisfang',
  addressPostcode: 'Póstnúmer',
  addressCity: 'Staður',
  addressSource: 'Byggir á upplýsingum frá HMS',
  amountNotANumber: 'Sláðu inn tölu.',
  amountNoDecimals: 'Sláðu inn heila tölu.',
  datePickerPreviousMonth: 'Fyrri mánuður',
  datePickerNextMonth: 'Næsti mánuður',
  datePickerChooseMonth: 'Mánuður',
  datePickerChooseYear: 'Ár',
  datePickerWeek: (first: string, last: string) => `${first} til ${last}`,
  datePickerWeekSelected: 'valin',
  datePickerThisWeek: 'þessi vika',
  datePickerBackToCalendar: 'Aftur í dagatal',
  datePickerOpenTime: 'Veldu tíma',
  datePickerKeyboardHint: 'Alt+ör niður til að velja úr dagatalinu.',
  datePickerTimeKeyboardHint: 'Alt+ör niður til að velja tíma.',
  datePickerTime: 'Tími',
  datePickerHour: 'Klukkustund',
  datePickerMinute: 'Mínúta',
  datePickerNextHour: 'Næsta klukkustund',
  datePickerPreviousHour: 'Fyrri klukkustund',
  datePickerNextMinute: 'Næsta mínúta',
  datePickerPreviousMinute: 'Fyrri mínúta',
  datePickerBackToTime: 'Aftur í tíma',
  datePickerDateLetters: 'dd mm áááá',
  datePickerTimeLetters: 'kk mm',
  datePickerOpenCalendar: 'Opna dagatal',
  datePickerDialog: 'Veldu dagsetningu',
  datePickerApply: 'Nota',
  datePickerCancel: 'Hætta við',
  datePickerStart: 'Upphafsdagur',
  datePickerEnd: 'Lokadagur',
  datePickerInvalid: 'Sláðu inn gilda dagsetningu',
  datePickerOutOfRange: 'Þessi dagsetning er ekki leyfð',
  ruleRequired: 'Þennan reit þarf að fylla út.',
  ruleEmail: 'Sláðu inn gilt netfang.',
  ruleMin: (length: number) =>
    singular(length)
      ? `Hér þarf að vera að minnsta kosti ${length} stafur.`
      : `Hér þurfa að vera að minnsta kosti ${length} stafir.`,
  ruleMax: (length: number) =>
    singular(length)
      ? `Hér má vera í mesta lagi ${length} stafur.`
      : `Hér mega vera í mesta lagi ${length} stafir.`,
  ruleMinValue: (min: string) => `Talan má ekki vera lægri en ${min}.`,
  ruleMaxValue: (max: string) => `Talan má ekki vera hærri en ${max}.`,
  ruleBetween: (min: string, max: string) => `Sláðu inn tölu á bilinu ${min} til ${max}.`,
  ruleNumeric: 'Sláðu aðeins inn tölustafi.',
  ruleInteger: 'Sláðu inn heila tölu.',
  ruleDecimal: 'Sláðu inn tölu.',
  ruleDecimalPlaces: (decimals: number) =>
    `Sláðu inn tölu með í mesta lagi ${decimals} ${singular(decimals) ? 'aukastaf' : 'aukastöfum'}.`,
  ruleRegex: 'Þetta er ekki á réttu formi.',
  ruleLength: (length: number) =>
    singular(length)
      ? `Hér þarf að vera nákvæmlega ${length} stafur.`
      : `Hér þurfa að vera nákvæmlega ${length} stafir.`,
  ruleDigits: (length: number) =>
    `Sláðu inn ${length} ${singular(length) ? 'tölustaf' : 'tölustafi'}.`,
  ruleOneOf: 'Veldu einn af valkostunum.',
  ruleNotOneOf: 'Þetta gildi er ekki leyft.',
  ruleConfirmed: 'Reitirnir tveir stemma ekki saman.',
  ruleUrl: 'Sláðu inn gilt veffang.',
};

export default isIS;
