<script setup lang="ts">
/** The way in: a picture beside one button. The visitor signs in on the shop's own sign-in page, where a code
 *  comes by email, and is brought back to `returnTo`; no field here ever holds a secret. */
import { computed, ref } from 'vue';
import { Button, EditorPlaceholder, Notice, Section } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import { useAccount, useQueryValue } from '../../app/composables/useAccount';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { useUiId } from '../../app/composables/useUiId';
import UiImageSlot from '../../app/components/UiImageSlot.vue';
import EldraRouterLink from '../../app/components/EldraRouterLink.vue';
import { ACCOUNT_PATHS, safeReturnTo } from '../../app/storefront/account';
import { stripStega } from '@eldrajs/theme-core/stega';
import { authorText } from '../../app/utils/authorText';

const props = defineProps<{ entry: EldraBlockEntry<'account-sign-in'> }>();
const { data } = useBlockData(props, 'account-sign-in');
const { t } = useI18n();
const editing = useEditing();
const { account, phase, session, mounted } = useAccount();
const queryReturnTo = useQueryValue('returnTo');
const headingId = `account-sign-in-heading-${useUiId()}`;

const heading = computed(() => authorText(data.value.heading));
const text = computed(() => authorText(data.value.text));
const showCreateAccountNote = computed(() => data.value.showCreateAccountNote === true);
/** A `?returnTo=` is read after mount only: the prerendered file has no query, and hydration must match it. */
const destination = computed(() =>
  safeReturnTo(
    (mounted.value ? queryReturnTo.value : null) ??
      (stripStega(data.value.returnTo ?? '').trim() || ACCOUNT_PATHS.profile)
  )
);
const signInHref = computed(() => account.signInHref(destination.value));
const name = computed(() => {
  const user = session.value?.user;
  return [user?.firstName, user?.lastName].filter(Boolean).join(' ') || user?.email || '';
});

const signingOut = ref(false);
const signOutError = ref('');
async function signOut(): Promise<void> {
  if (signingOut.value) return;
  signingOut.value = true;
  signOutError.value = '';
  const result = await account.signOut();
  signingOut.value = false;
  if (result.ok) window.location.assign('/');
  else signOutError.value = t('account.signInBlock.signOutFailed');
}
</script>

<template>
  <Section spacing="none" :labelled-by="headingId">
    <div
      class="sign-in wide:min-h-184 wide:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] mx-[var(--edge)] grid"
    >
      <div class="wide:h-auto relative h-96">
        <UiImageSlot :picture="data.image" sizes="(min-width: 1001px) 58vw, 100vw" />
      </div>
      <div
        class="wide:px-[clamp(1.25rem,5vw,5.5rem)] wide:py-12 flex min-w-0 flex-col justify-end gap-6 px-[var(--gut)] pt-10 pb-16"
      >
        <h1 :id="headingId" class="text-panel">{{ heading || t('account.signInBlock.title') }}</h1>

        <EditorPlaceholder
          v-if="editing"
          :label="t('account.editorHintLabel')"
          :help="t('account.editorHintHelp')"
        />

        <template v-if="phase === 'signed-in'">
          <p>{{ t('account.signInBlock.signedInAs', { name }) }}</p>
          <div class="flex flex-wrap gap-2">
            <Button
              variant="primary"
              :href="ACCOUNT_PATHS.profile"
              :as="EldraRouterLink"
              :label="t('account.signInBlock.goToAccount')"
            />
            <Button
              type="button"
              variant="outline"
              :loading="signingOut"
              :label="t('account.signInBlock.signOut')"
              @click="signOut"
            />
          </div>
          <p v-if="signOutError" role="alert" class="text-danger">{{ signOutError }}</p>
        </template>

        <Notice
          v-else-if="phase === 'unavailable'"
          tone="info"
          :heading-level="2"
          :title="t('account.unavailableTitle')"
          :text="t('account.unavailableText')"
          data-account-state="unavailable"
        />

        <template v-else>
          <p>{{ text || t('account.signInBlock.text') }}</p>
          <Button
            variant="primary"
            size="lg"
            block
            :href="signInHref"
            :label="t('account.signIn')"
            class="underline-hover"
          />
          <p v-if="showCreateAccountNote" class="text-muted" data-create-account-note>
            {{ t('account.signInBlock.createAccountNote') }}
          </p>
        </template>
      </div>
    </div>
  </Section>
</template>
