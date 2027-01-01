import type { DeclaredFormSeed } from '@eldrajs/vite-plugin-theme';

/**
 * The forms a site on this theme starts with. Studio makes each once, and a merchant's own changes to
 * it win from then on. Every label and message has a text in each language the theme has.
 *
 * The order of the fields is the form's two columns.
 */
export const starterFormSeeds = (): DeclaredFormSeed[] => [
  {
    key: 'gisting',
    name: 'Fyrirspurn um gistingu',
    fields: [
      {
        id: 'name',
        type: 'text',
        required: true,
        label: { 'en-US': 'Name', 'is-IS': 'Nafn' },
        validation: { maxLength: 120 },
      },
      {
        id: 'email',
        type: 'email',
        required: true,
        label: { 'en-US': 'Email address', 'is-IS': 'Netfang' },
      },
      {
        id: 'arrival',
        type: 'text',
        required: true,
        label: { 'en-US': 'Arrival', 'is-IS': 'Komudagur' },
        placeholder: { 'en-US': 'e.g. 12 June', 'is-IS': 't.d. 12. júní' },
        validation: { maxLength: 40 },
      },
      {
        id: 'departure',
        type: 'text',
        required: true,
        label: { 'en-US': 'Departure', 'is-IS': 'Brottfarardagur' },
        placeholder: { 'en-US': 'e.g. 14 June', 'is-IS': 't.d. 14. júní' },
        validation: { maxLength: 40 },
      },
      {
        id: 'guests',
        type: 'number',
        required: true,
        label: { 'en-US': 'Number of guests', 'is-IS': 'Fjöldi gesta' },
      },
      {
        id: 'room',
        type: 'select',
        required: false,
        label: { 'en-US': 'Room', 'is-IS': 'Herbergi' },
        placeholder: { 'en-US': 'Not decided', 'is-IS': 'Ekki ákveðið' },
        options: [
          { value: 'small', label: { 'en-US': 'Small room', 'is-IS': 'Lítið herbergi' } },
          { value: 'large', label: { 'en-US': 'Large room', 'is-IS': 'Stórt herbergi' } },
          { value: 'suite', label: { 'en-US': 'Suite', 'is-IS': 'Svíta' } },
        ],
      },
      {
        id: 'message',
        type: 'textarea',
        required: false,
        label: { 'en-US': 'Message', 'is-IS': 'Skilaboð' },
        validation: { maxLength: 2000 },
      },
    ],
    actions: { notify: true, confirm: true },
    success: {
      message: {
        'en-US':
          'We will look at your dates and answer by email. If you do not hear from us, check your spam folder or call us.',
        'is-IS':
          'Við skoðum dagana og svörum á netfangið þitt. Ef svarið berst ekki skaltu kíkja í ruslpóstinn eða hringja í okkur.',
      },
    },
  },
];
