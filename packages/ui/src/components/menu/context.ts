import type { InjectionKey } from 'vue';

/** Closes the menu a `MenuItem` sits in and returns focus to its trigger. */
export const MENU_CLOSE_KEY: InjectionKey<() => void> = Symbol('eldra-ui:menu-close');
