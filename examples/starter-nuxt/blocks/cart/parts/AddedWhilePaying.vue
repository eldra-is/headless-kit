<script setup lang="ts">
import { Notice } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import { useStorefront } from '../../../app/composables/useStorefront';

/** Says that what the cart holds is not part of the order just paid (`app/storefront/checkoutCart.ts`). */
const cart = useStorefront().cart;
const { t } = useI18n();
</script>

<template>
  <Notice
    v-if="cart.addedWhilePaying.value"
    tone="info"
    :text="cart.count.value === 1 ? t('cart.addedWhilePayingOne') : t('cart.addedWhilePayingMany')"
    data-eldra-cart-added-while-paying
  />
</template>
