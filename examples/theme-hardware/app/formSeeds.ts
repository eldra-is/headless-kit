import type { DeclaredFormSeed } from '@eldrajs/vite-plugin-theme';

/**
 * The forms a site on this theme starts with. Studio makes each once, and a merchant's own changes to
 * it win from then on. Every label and message has a text in each language the theme has.
 */
export const starterFormSeeds = (): DeclaredFormSeed[] => [
  {
    key: 'contact',
    name: 'Contact',
    fields: [
      {
        id: 'name',
        type: 'text',
        required: true,
        label: { 'en-US': 'Name', 'is-IS': 'Nafn' },
      },
      {
        id: 'email',
        type: 'email',
        required: true,
        label: { 'en-US': 'E-mail', 'is-IS': 'Netfang' },
      },
      {
        id: 'message',
        type: 'textarea',
        required: true,
        label: { 'en-US': 'What can we help with?', 'is-IS': 'Hvernig getum við aðstoðað?' },
        validation: { minLength: 10, maxLength: 4000 },
      },
    ],
    actions: { notify: true, confirm: true },
    success: {
      message: {
        'en-US': 'Thank you. We will answer by e-mail.',
        'is-IS': 'Takk fyrir. Við svörum í tölvupósti.',
      },
    },
  },
];
