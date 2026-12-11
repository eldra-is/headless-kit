import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import type { Component } from 'vue';
import { ELDRA_KEY, type EldraContext } from '@eldrajs/theme-vue';
import { mountOptions } from './mountBlock';
import { createDemoStorefront, type DemoStorefrontOptions } from '../../app/storefront/demo';
import { STOREFRONT_KEY, type StorefrontSource } from '../../app/storefront/types';
import type { StorefrontAccount } from '../../app/storefront/account';

/**
 * Mounts an account block with the demo storefront signed in as `account` (a consumer by default),
 * attached to the document so focus moves are real, and waits for the session and the block's own
 * reads to settle. `override` replaces account methods, for a refusal the demo never gives.
 */
export async function mountAccountBlock(
  block: Component,
  data: Record<string, unknown>,
  options: DemoStorefrontOptions & {
    override?: Partial<StorefrontAccount>;
    locale?: string;
    editing?: boolean;
  } = {}
): Promise<{ wrapper: VueWrapper; storefront: StorefrontSource }> {
  const { override, locale, editing, ...demo } = options;
  const base = createDemoStorefront(demo);
  const storefront: StorefrontSource = {
    ...base,
    account: { ...base.account, ...override },
  };
  const entry = { id: 'account-block', data };
  const mounted = mountOptions({ entry }, { locale });
  if (editing) {
    const context = mounted.global.provide[ELDRA_KEY as symbol] as EldraContext;
    context.preview.active = true;
    context.preview.mode = 'edit';
  }
  const wrapper = mount(block as never, {
    props: { entry },
    global: {
      ...mounted.global,
      provide: { ...mounted.global.provide, [STOREFRONT_KEY]: storefront },
    },
    attachTo: document.body,
  });
  await settle();
  return { wrapper, storefront };
}

/** Lets every demo read (each resolves a tick later) and the renders after it finish. */
export async function settle(): Promise<void> {
  for (let round = 0; round < 4; round += 1) await flushPromises();
}
