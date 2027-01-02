import type { DeclaredFormSeed } from '@eldrajs/vite-plugin-theme';

/**
 * The form a site on this theme starts with: a tip to the newsroom. Studio makes it once, and the
 * newsroom's own changes to it win from then on.
 */
export const starterFormSeeds = (): DeclaredFormSeed[] => [
  {
    key: 'tip',
    name: 'Ábending',
    fields: [
      {
        id: 'message',
        type: 'textarea',
        required: true,
        label: { 'en-US': 'What is happening?', 'is-IS': 'Hvað er að frétta?' },
        validation: { maxLength: 4000 },
      },
      {
        id: 'name',
        type: 'text',
        required: false,
        label: { 'en-US': 'Name', 'is-IS': 'Nafn' },
        validation: { maxLength: 120 },
      },
      {
        id: 'email',
        type: 'email',
        required: false,
        label: { 'en-US': 'Email', 'is-IS': 'Netfang' },
        validation: { maxLength: 254 },
      },
      {
        id: 'phone',
        type: 'phone',
        required: false,
        label: { 'en-US': 'Phone', 'is-IS': 'Sími' },
        validation: { maxLength: 40 },
      },
      {
        id: 'may_name',
        type: 'checkbox',
        required: false,
        label: {
          'en-US': 'You may name me in the story',
          'is-IS': 'Það má nefna mig í fréttinni',
        },
      },
    ],
    actions: { notify: true, confirm: false },
    success: {
      message: {
        'en-US':
          'We read every tip. If you left an email address or a phone number we may get in touch.',
        'is-IS':
          'Við lesum allar ábendingar. Ef þú skildir eftir netfang eða síma gætum við haft samband.',
      },
    },
  },
];
