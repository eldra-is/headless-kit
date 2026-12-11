import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { defineComponent, h } from 'vue';
import { Link } from '@eldrajs/ui';
import EldraRouterLink from '../../app/components/EldraRouterLink.vue';
import { useI18n } from 'vue-i18n';
import page from '../../pages/sign-in.page.json';
import { renderPageFixtureRegions, type PageFixture } from '../support/pageBlocks';
import { withDemoChrome } from '../support/demoChrome';

const fixture = page as unknown as PageFixture;

/**
 * The seeded `/sign-in` page (`pages/sign-in.page.json`, docs/my-account.md): the shared header, the
 * `account-sign-in` block, the shared footer. The demo storefront has a consumer signed in.
 */
const SignInPage = defineComponent({
  name: 'SignInPageStory',
  setup() {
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
      ...renderPageFixtureRegions(withDemoChrome(fixture), 'Pages/Sign in story'),
    ];
  },
});

const meta: Meta<typeof SignInPage> = {
  title: 'Pages/Sign in',
  component: SignInPage,
};
export default meta;

type Story = StoryObj<typeof SignInPage>;

export const Default: Story = {};
