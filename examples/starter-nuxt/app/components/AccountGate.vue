<script setup lang="ts">
/**
 * What an account block shows before it can show the account: a status line while the session is
 * read (also the prerendered state), a notice where this host cannot sign anyone in, a retry when
 * the read failed, and a sign-in prompt for a visitor who is signed out. The block's own content is
 * the default slot, rendered only once someone is signed in.
 */
import { Button, EmptyState, Notice, Spinner } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import { iconComponent } from '../composables/iconComponent';
import type { AccountPhase } from '../composables/useAccount';
import { ACCOUNT_PATHS } from '../storefront/account';
import EldraRouterLink from './EldraRouterLink.vue';

const props = defineProps<{
  phase: AccountPhase;
  signInHref: string;
  /** The heading level of the sign-in prompt's title, under the block's own heading. */
  headingLevel?: 2 | 3;
}>();
const emit = defineEmits<{ retry: [] }>();
const { t } = useI18n();
const UserIcon = iconComponent('user');
</script>

<template>
  <slot v-if="props.phase === 'signed-in'" />
  <p
    v-else-if="props.phase === 'loading'"
    role="status"
    class="text-muted flex items-center gap-2 py-8"
    data-account-state="loading"
  >
    <Spinner />
    <span>{{ t('account.loading') }}</span>
  </p>
  <Notice
    v-else-if="props.phase === 'unavailable'"
    tone="info"
    :heading-level="props.headingLevel ?? 2"
    :title="t('account.unavailableTitle')"
    :text="t('account.unavailableText')"
    data-account-state="unavailable"
  />
  <EmptyState
    v-else-if="props.phase === 'failed'"
    variant="error"
    :heading-level="props.headingLevel ?? 2"
    :title="t('account.errorTitle')"
    data-account-state="failed"
  >
    <template #actions>
      <Button type="button" variant="primary" :label="t('account.retry')" @click="emit('retry')" />
    </template>
  </EmptyState>
  <EmptyState
    v-else
    :icon="UserIcon"
    :heading-level="props.headingLevel ?? 2"
    :title="t('account.signedOutTitle')"
    :text="t('account.signedOutText')"
    data-account-state="signed-out"
  >
    <template #actions>
      <Button variant="primary" :href="props.signInHref" :label="t('account.signIn')" />
      <Button
        variant="outline"
        :href="ACCOUNT_PATHS.register"
        :as="EldraRouterLink"
        :label="t('account.createAccount')"
      />
    </template>
  </EmptyState>
</template>
