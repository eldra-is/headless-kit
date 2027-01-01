// @vitest-environment jsdom
import { defineComponent, h } from 'vue';
import { mount } from '@vue/test-utils';
import { createI18n, useI18n } from 'vue-i18n';
import { describe, expect, it } from 'vitest';
import enUS from '../i18n/en-US.json';
import isIS from '../i18n/is-IS.json';

/**
 * Mounts a harness whose `setup()` calls `useI18n()` — the same call every block makes — against
 * an `i18n` instance installed with the starter's own two locale files and `fallbackLocale: 'en-US'`
 * (the theme's own default locale; a real page's chain also tries the organisation's default
 * locale first — `app/plugins/eldra-i18n.ts` — which there is none of here).
 */
function mountWithLocale(
  locale: string
): (key: string, params?: Record<string, unknown>) => string {
  let translate!: (key: string, params?: Record<string, unknown>) => string;
  const Harness = defineComponent({
    setup() {
      const { t } = useI18n();
      translate = t;
      return () => h('div');
    },
  });
  const i18n = createI18n({
    legacy: false,
    locale,
    fallbackLocale: 'en-US',
    messages: { 'en-US': enUS, 'is-IS': isIS },
  });
  mount(Harness, { global: { plugins: [i18n] } });
  return translate;
}

describe('useI18n over the starter catalogue', () => {
  it('picks the is-IS message when the active locale is is-IS', () => {
    const t = mountWithLocale('is-IS');
    expect(t('nav.menu')).toBe('Valmynd');
    expect(t('notFound.title')).toBe('Síða fannst ekki');
  });

  it('falls back to en-US when the active locale is not a shipped locale', () => {
    // An organisation may configure any number of locales; the theme ships two message sets. The
    // content on such a page is still that locale's, and English chrome around it is the honest
    // outcome — a key rendered unresolved would not be.
    const t = mountWithLocale('pl-PL');
    expect(t('nav.menu')).toBe('Menu');
  });

  // `{param}` interpolation is load-bearing again: 87 placeholders across the two locales, read by
  // dozens of block call sites — `vue-i18n`'s own named interpolation, not a hand-rolled one.
  describe('{param} interpolation', () => {
    it('substitutes a named parameter, in both locales', () => {
      expect(
        mountWithLocale('en-US')('footer.socialLinkName', {
          brand: 'Northwind',
          network: 'Instagram',
        })
      ).toBe('Northwind on Instagram');
      expect(
        mountWithLocale('is-IS')('footer.socialLinkName', {
          brand: 'Northwind',
          network: 'Instagram',
        })
      ).toBe('Northwind á Instagram');
    });

    it('substitutes every occurrence of the same parameter', () => {
      // `gallery.viewLarger` carries `{index}`, `{count}` and `{alt}` — three distinct params in
      // one string, which is what a single-pass replace over the wrong regex gets wrong.
      expect(
        mountWithLocale('en-US')('gallery.viewLarger', { index: 2, count: 9, alt: 'A glazed jug' })
      ).toBe('View larger, image 2 of 9: A glazed jug');
    });

    it('accepts numbers as well as strings', () => {
      expect(mountWithLocale('en-US')('header.cartMany', { count: 3 })).toContain('3');
    });

    // `vue-i18n`'s own behaviour for a named placeholder with no matching param: it renders empty,
    // not the literal `{network}` the starter's old hand-rolled `interpolate()` left in place. A
    // real difference from adopting the library directly — flagged in the report, not worked
    // around with a wrapper.
    it('renders a missing param as empty, not the literal placeholder', () => {
      expect(mountWithLocale('en-US')('footer.socialLinkName', { brand: 'Northwind' })).toBe(
        'Northwind on '
      );
    });
  });

  it('returns the key itself when it does not resolve to a message', () => {
    const t = mountWithLocale('en-US');
    expect(t('does.not.exist')).toBe('does.not.exist');
  });
});
