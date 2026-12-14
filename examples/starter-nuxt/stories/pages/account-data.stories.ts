import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { defineComponent, h, provide, type PropType } from 'vue';
import { Link } from '@eldrajs/ui';
import EldraRouterLink from '../../app/components/EldraRouterLink.vue';
import { useI18n } from 'vue-i18n';
import page from '../../pages/account-data.page.json';
import { createDemoStorefront, type DemoStorefrontOptions } from '../../app/storefront/demo';
import { STOREFRONT_KEY } from '../../app/storefront/types';
import { renderPageFixtureRegions, type PageFixture } from '../support/pageBlocks';
import { withDemoChrome } from '../support/demoChrome';

const fixture = page as unknown as PageFixture;

/**
 * The seeded `/account-data` page (`pages/account-data.page.json`, docs/my-account.md): the shared
 * header, the `account-data` block, the shared footer. The demo storefront has a consumer signed in
 * with a glasses prescription kept many times and a type kept once that uses every field type; the
 * other stories are the states a shopper can be in.
 */
const AccountDataPage = defineComponent({
  name: 'AccountDataPageStory',
  props: {
    /** Replaces the decorator's demo storefront, for a state it does not show. */
    demo: { type: Object as PropType<DemoStorefrontOptions | null>, default: null },
  },
  setup(props) {
    if (props.demo !== null) provide(STOREFRONT_KEY, createDemoStorefront(props.demo));
    const { t } = useI18n();
    return () => [
      h(
        Link,
        {
          href: '#main',
          as: EldraRouterLink,
          variant: 'standalone',
          class:
            'bg-primary text-primary-contrast rounded-md sr-only px-4 py-2 focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50',
        },
        () => t('nav.skipToContent')
      ),
      ...renderPageFixtureRegions(withDemoChrome(fixture), 'Pages/Account saved data story'),
    ];
  },
});

const meta: Meta<typeof AccountDataPage> = {
  title: 'Pages/Account saved data',
  component: AccountDataPage,
};
export default meta;

type Story = StoryObj<typeof AccountDataPage>;

export const Default: Story = {};

/** An old sign-in: private values read Hidden, and a note offers to sign in again. */
export const PrivateDetailsHidden: Story = {
  args: { demo: { accountDataRevealed: false } },
};

/** A company's buyer reads the company's details; only its admins change them. */
export const CompanyBuyer: Story = {
  args: { demo: { account: 'business' } },
};

/** A shop without saved data, where the seeded page still exists: one calm line. */
export const NothingToKeep: Story = {
  args: { demo: { accountDataTypes: 'disabled' } },
};
