import type { EldraWaitlistJoinResult, EldraWaitlistNotice } from '@eldrajs/sdk';
import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { isIS } from '../../messages/is-IS';
import NotifyMeForm from './NotifyMeForm.vue';
import type { NotifyMeFormClient } from './types';

type Answer = 'pending' | 'in-stock' | 'rate-limited';

const NOTICE: EldraWaitlistNotice = {
  show: true,
  version: '2026-12-07',
  sentence: {
    'is-IS':
      'Við sendum þér póst til að staðfesta netfangið. Þú færð svo einn póst þegar varan kemur aftur.',
    'en-US':
      "We'll email you a link to confirm your address, then one email when this is back in stock.",
  },
  newsletterLabel: {
    'is-IS': 'Já takk, sendið mér líka fréttir og tilboð frá Prófunarbúð í tölvupósti',
    'en-US': 'Yes, also send me news and offers from Prófunarbúð by email',
  },
};

function storyClient(answer: Answer): NotifyMeFormClient {
  const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
  return {
    waitlists: {
      async notice() {
        await wait(300);
        return NOTICE;
      },
      async join(): Promise<EldraWaitlistJoinResult> {
        await wait(600);
        if (answer === 'pending') return { status: 'pending' };
        throw Object.assign(new Error('refused'), {
          status: answer === 'in-stock' ? 409 : 429,
          errorId: answer === 'in-stock' ? 'MARKETING_WAITLIST_IN_STOCK' : undefined,
        });
      },
    },
  };
}

const meta = {
  title: 'Forms/NotifyMeForm',
  component: NotifyMeForm,
  tags: ['autodocs'],
  argTypes: {
    client: { table: { disable: true } },
    classes: { table: { disable: true } },
    messages: { table: { disable: true } },
  },
  parameters: {
    docs: {
      description: {
        component: [
          'The "notify me" form for a sold-out variant, through `@eldrajs/sdk`\'s',
          "`client.waitlists`. Each story's fake client answers the way its name says, after a",
          'short wait. See the README, "Notify me".',
        ].join('\n'),
      },
    },
  },
  render: (args) => ({
    components: { NotifyMeForm },
    setup: () => ({ args }),
    template: '<div class="max-w-narrow"><NotifyMeForm v-bind="args" /></div>',
  }),
} satisfies Meta<typeof NotifyMeForm>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A new address: the confirmation email is on its way. */
export const Pending: Story = {
  args: {
    client: storyClient('pending'),
    productId: 'p-1',
    variantId: 'v-1',
    locale: 'en-US',
    notice: NOTICE,
    pagePath: '/products/tee',
  },
};

/** The variant came back while the page was open. */
export const InStock: Story = { args: { ...Pending.args, client: storyClient('in-stock') } };

export const RateLimited: Story = {
  args: { ...Pending.args, client: storyClient('rate-limited') },
};

export const Icelandic: Story = {
  args: { ...Pending.args, locale: 'is-IS', messages: isIS },
};
