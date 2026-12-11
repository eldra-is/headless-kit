<script setup lang="ts">
/**
 * Sign in: the page a "Sign in" link leads to. The platform signs the visitor in on the shop's own
 * sign-in page (`/_eldra/account/login`: a code by email for a personal login, a password for a
 * business one) and brings them back to `returnTo`, so this block holds no email field, no password
 * field and no secret. There is no register form either: where the shop's registration is open, the
 * first sign-in creates the account, which the optional note says. Once the session says someone
 * is signed in, the block says who they are, with a way to their account and a sign-out.
 *
 * The prerendered file shows the sign-in button: it works before the session has been read, and a
 * visitor who is signed in sees it replaced a moment after the page opens.
 */
import { computed, ref } from 'vue';
import { Button, Container, EditorPlaceholder, Notice, Section } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import { useAccount, useQueryValue } from '../../app/composables/useAccount';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { useUiId } from '../../app/composables/useUiId';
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
  <Section spacing="md" :labelled-by="headingId">
    <Container width="narrow">
      <div class="border-border bg-surface mx-auto grid max-w-[28rem] gap-5 rounded-lg border p-6">
        <h1 :id="headingId" class="font-heading text-text text-h3 leading-tight font-bold">
          {{ heading || t('account.signInBlock.title') }}
        </h1>

        <EditorPlaceholder
          v-if="editing"
          :label="t('account.editorHintLabel')"
          :help="t('account.editorHintHelp')"
        />

        <template v-if="phase === 'signed-in'">
          <p class="text-text">{{ t('account.signInBlock.signedInAs', { name }) }}</p>
          <div class="flex flex-wrap gap-3">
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
          <p v-if="signOutError" role="alert" class="text-danger text-body-sm">
            {{ signOutError }}
          </p>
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
          <p class="text-muted">{{ text || t('account.signInBlock.text') }}</p>
          <Button variant="primary" block :href="signInHref" :label="t('account.signIn')" />
          <p v-if="showCreateAccountNote" class="text-body-sm text-muted" data-create-account-note>
            {{ t('account.signInBlock.createAccountNote') }}
          </p>
        </template>
      </div>
    </Container>
  </Section>
</template>
